import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail } from "../email/dispatch"
import type { EmailEventPayload } from "../email/payload"
import { adminBaseUrl } from "../utils/admin-url"
import { RENEWAL_MAX_ATTEMPTS, renewalNextRetryAt, type RetryableCycle } from "../utils/renewal-retry"
import { DEFAULT_STAFF_NOTIFY_EMAIL } from "../utils/staff-notices"

const DAY = 86_400_000
const PAGE_SIZE = 100

type FailedCycle = RetryableCycle & { id: string; subscription_id: string; last_error?: string | null }
type RenewingSubscription = {
  reference: string
  status: string
  product_snapshot?: { product_title?: string | null; variant_title?: string | null } | null
  customer_snapshot?: { email?: string | null } | null
}

/**
 * Emails staff when a renewal fails before payment (out of stock, no shipping
 * option), and again when its retries stop. The dispatcher sends each key once.
 */
export default async function renewalFailureAlertsJob(container: MedusaContainer): Promise<void> {
  if (process.env.SMTP_ENABLED !== "true") return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const since = new Date(Date.now() - DAY)

  for (let skip = 0; ; skip += PAGE_SIZE) {
    const { data } = await query.graph({
      entity: "renewal_cycle",
      fields: ["id", "subscription_id", "status", "attempt_count", "processed_at", "generated_order_id", "last_error"],
      filters: { status: "failed", processed_at: { $gte: since } },
      pagination: { take: PAGE_SIZE, skip, order: { id: "ASC" } },
    })
    const cycles = data as unknown as FailedCycle[]
    for (const cycle of cycles) {
      // A cycle that owns an order reached payment; the payment-failed flow covers it.
      if (cycle.generated_order_id) continue
      try {
        const { data: [subscription] } = await query.graph({
          entity: "subscription",
          fields: ["id", "reference", "status", "product_snapshot", "customer_snapshot"],
          filters: { id: cycle.subscription_id },
        })
        const current = subscription as unknown as RenewingSubscription | undefined
        if (!current || !["active", "past_due"].includes(current.status)) continue
        await dispatchServiceEmail(buildAlert(cycle, current), container)
      } catch (error) {
        logger.error(`[Renewal alert] Could not alert staff about ${cycle.id}: ${error instanceof Error ? error.message : error}`)
      }
    }
    if (cycles.length < PAGE_SIZE) return
  }
}

function buildAlert(cycle: FailedCycle, subscription: RenewingSubscription): EmailEventPayload {
  const next = renewalNextRetryAt(cycle)
  const product = subscription.product_snapshot
  return {
    metricName: "Retail Renewal Needs Attention",
    profile: { email: process.env.RETAIL_SUBSCRIPTION_NOTIFY_EMAIL || DEFAULT_STAFF_NOTIFY_EMAIL },
    properties: {
      Reference: subscription.reference,
      Product: [product?.product_title, product?.variant_title].filter(Boolean).join(" / "),
      CustomerEmail: subscription.customer_snapshot?.email ?? undefined,
      Reason: cycle.last_error ?? undefined,
      Attempts: `${cycle.attempt_count} of ${RENEWAL_MAX_ATTEMPTS}`,
      NextRetry: next ? `${next.toISOString().slice(0, 16).replace("T", " ")} UTC` : undefined,
      Stopped: next === null,
      AdminURL: `${adminBaseUrl()}/app/subscriptions/renewals/${cycle.id}`,
    },
    uniqueId: `retail-renewal:${cycle.id}:${next ? "failed" : "stopped"}`,
  }
}

export const config = { name: "renewal-failure-alerts", schedule: "*/15 * * * *" }
