import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import { pauseSubscriptionWorkflow } from "@reorderjs/reorder/workflows"
import { PAYMENT_PAUSE_REASON } from "../utils/payment-pause-reason"

const PAGE_SIZE = 100
const MAX_PAGES = 100

type DunningCase = { id: string; status: string; renewal_order_id?: string | null; created_at: string | Date }
type PaymentCollection = { captured_amount?: number | string | null; payments?: { id: string }[] | null; payment_sessions?: { status: string }[] | null }
type RenewalOrder = { id: string; status: string; payment_collections?: (PaymentCollection | null)[] | null }

/**
 * When a renewal's payment retries end without success, the renewal order is
 * unpaid and nothing else would stop the subscription. This cancels that order,
 * which frees its stock, and pauses the subscription. The cancel comes first, so
 * a failed cancel leaves the subscription past due and the next run tries again.
 * An order that is paid, or may still be, is never touched.
 */
export default async function pauseUnpaidSubscriptionsJob(container: MedusaContainer): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  // Pausing removes rows from the past due filter, so collect every id before acting.
  const ids: string[] = []
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data } = await query.graph({
      entity: "subscription",
      fields: ["id"],
      filters: { status: "past_due" },
      pagination: { take: PAGE_SIZE, skip: page * PAGE_SIZE, order: { id: "ASC" } },
    })
    ids.push(...(data as { id: string }[]).map((row) => row.id))
    if (data.length < PAGE_SIZE) break
    if (page === MAX_PAGES - 1) logger.error("[Unpaid subscriptions] Past due scan reached its page limit; review backlog")
  }

  for (const id of ids) {
    try {
      await pauseIfUnpaid(container, id)
    } catch (error) {
      logger.error(`[Unpaid subscriptions] Could not pause subscription ${id}; it will be tried again: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
}

async function pauseIfUnpaid(container: MedusaContainer, subscriptionId: string): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: current } = await query.graph({ entity: "subscription", fields: ["id", "status"], filters: { id: subscriptionId } })
  if ((current[0] as { status?: string } | undefined)?.status !== "past_due") return

  const { data: cases } = await query.graph({
    entity: "dunning_case",
    fields: ["id", "status", "renewal_order_id", "created_at"],
    filters: { subscription_id: subscriptionId },
  })
  const newest = (cases as unknown as DunningCase[]).reduce<DunningCase | undefined>(
    (latest, candidate) => (!latest || new Date(candidate.created_at).getTime() > new Date(latest.created_at).getTime() ? candidate : latest),
    undefined,
  )
  if (newest?.status !== "unrecovered") return

  if (newest.renewal_order_id) {
    const { data: orders } = await query.graph({
      entity: "order",
      fields: ["id", "status", "payment_collections.id", "payment_collections.captured_amount", "payment_collections.payments.id", "payment_collections.payment_sessions.status"],
      filters: { id: newest.renewal_order_id },
    })
    const order = orders[0] as unknown as RenewalOrder | undefined
    if (!order) {
      logger.error(`[Unpaid subscriptions] Subscription ${subscriptionId} was left past due: its renewal order ${newest.renewal_order_id} was not found`)
      return
    }
    if (mayBePaid(order)) {
      logger.error(`[Unpaid subscriptions] Subscription ${subscriptionId} was left past due: renewal order ${order.id} has a paid or unsettled payment and needs a person to review it`)
      return
    }
    if (order.status !== "canceled") {
      await cancelOrderWorkflow(container).run({ input: { order_id: order.id } })
    }
  }

  await pauseSubscriptionWorkflow(container).run({ input: { id: subscriptionId, reason: PAYMENT_PAUSE_REASON } })
}

/** Paid, or not known to have failed: a payment Stripe is still working on could yet succeed. */
function mayBePaid(order: RenewalOrder): boolean {
  return (order.payment_collections ?? []).some((collection) =>
    Boolean(collection) && (
      Number(collection!.captured_amount ?? 0) > 0 ||
      (collection!.payments ?? []).length > 0 ||
      (collection!.payment_sessions ?? []).some((session) => !["error", "canceled"].includes(session.status))
    ),
  )
}

export const config = { name: "pause-unpaid-subscriptions", schedule: "*/15 * * * *" }
