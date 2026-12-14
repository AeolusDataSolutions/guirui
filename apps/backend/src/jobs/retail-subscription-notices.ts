import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { dispatchServiceEmail } from "../email/dispatch"
import {
  PAYMENT_PAUSED_METRIC,
  STARTED_METRIC,
  activityNotice,
  makePayload,
  paymentPausedEligible,
  paymentPausedKey,
  reminderEligible,
  startedKey,
  startedNotice,
  type Activity,
  type Cycle,
  type Subscription,
} from "../utils/retail-subscription-notices/notices"
import { loadStartedGroup } from "../utils/retail-subscription-notices/started-group"

const PAGE_SIZE = 100
const MAX_PAGES = 100
const DAY = 86_400_000
const subscriptionFields = ["id", "reference", "status", "variant_id", "created_at", "started_at", "next_renewal_at", "cancel_effective_at", "cancelled_at", "paused_at", "skip_next_cycle", "is_trial", "trial_ends_at", "frequency_value", "frequency_interval", "product_snapshot", "customer_snapshot", "shipping_address", "pricing_snapshot", "metadata"]
type DunningCase = {
  id: string
  subscription_id: string
  renewal_cycle_id: string
  status: string
  created_at: string | Date
  metadata?: Record<string, unknown> | null
}
const unresolvedStatuses = ["open", "retry_scheduled", "retrying", "awaiting_manual_resolution"]
const dunningFields = ["id", "subscription_id", "renewal_cycle_id", "status", "created_at", "metadata"]
let warnedInvalidStart = false

export default async function retailSubscriptionNoticesJob(container: MedusaContainer): Promise<void> {
  if (process.env.RETAIL_SUBSCRIPTION_EMAIL_ENABLED !== "true" || process.env.SMTP_ENABLED !== "true") return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const startText = process.env.RETAIL_SUBSCRIPTION_EMAIL_START_AT ?? ""
  const start = Date.parse(startText)
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(startText) || !Number.isFinite(start)) {
    if (!warnedInvalidStart) logger.warn("[Retail subscription email] Set RETAIL_SUBSCRIPTION_EMAIL_START_AT to a valid UTC ISO timestamp before enabling notices")
    warnedInvalidStart = true
    return
  }
  warnedInvalidStart = false
  const now = new Date()
  if (start > now.getTime()) return
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  async function getSubscription(id: string): Promise<Subscription | undefined> {
    const { data } = await query.graph({ entity: "subscription", fields: subscriptionFields, filters: { id } })
    return data[0] as unknown as Subscription | undefined
  }
  async function pages<T extends { id: string }>(entity: string, fields: string[], filters: Record<string, unknown>, process: (record: T) => Promise<void>) {
    for (let page = 0; page < MAX_PAGES; page++) {
      const { data } = await query.graph({ entity, fields, filters, pagination: { take: PAGE_SIZE, skip: page * PAGE_SIZE, order: { id: "ASC" } } })
      for (const record of data as unknown as T[]) {
        try { await process(record) } catch { logger.error(`[Retail subscription email] Delivery failed for ${entity} ${record.id}; it will be retried within the notice window`) }
      }
      if (data.length < PAGE_SIZE) return
    }
    logger.error(`[Retail subscription email] ${entity} scan reached its page limit; review backlog`)
  }
  await pages("subscription_log", ["id", "subscription_id", "event_type", "created_at", "metadata", "new_state"], {
    event_type: ["subscription.created", "subscription.canceled", "cancellation.finalized"],
    created_at: { $gte: new Date(Math.max(start, now.getTime() - DAY)), $lte: now },
  }, async (a: Activity) => {
    const s = await getSubscription(a.subscription_id)
    if (!s) return
    const notice = activityNotice(a, s)
    if (!notice) return
    if (notice.metric === STARTED_METRIC) {
      await sendStartedNotice(container, s)
      return
    }
    const payload = makePayload(s, notice.metric, notice.key, s.next_renewal_at ?? undefined)
    if (payload) await dispatchServiceEmail(payload, container)
  })
  // Reorder 1.1.1 persists the payment-qualified case rather than an activity event.
  await pages("dunning_case", dunningFields, {
    created_at: { $gte: new Date(Math.max(start, now.getTime() - DAY)), $lte: now },
    status: unresolvedStatuses,
  }, async (candidate: DunningCase) => {
    if (!candidate.renewal_cycle_id) return
    const subscription = await getSubscription(candidate.subscription_id)
    if (!subscription || !["active", "past_due"].includes(subscription.status) || subscription.paused_at || subscription.cancelled_at || subscription.cancel_effective_at) return
    const started = subscription.started_at ? new Date(subscription.started_at).getTime() : NaN
    if (!Number.isFinite(started) || started < start) return
    const { data: cycles } = await query.graph({ entity: "renewal_cycle", fields: ["id", "subscription_id"], filters: { id: candidate.renewal_cycle_id } })
    const cycle = cycles[0] as unknown as Pick<Cycle, "id" | "subscription_id"> | undefined
    if (!cycle || cycle.id !== candidate.renewal_cycle_id || cycle.subscription_id !== subscription.id) return
    // A case may have recovered since the scan. Re-read its current state immediately before delivery.
    const { data: cases } = await query.graph({ entity: "dunning_case", fields: dunningFields, filters: { id: candidate.id } })
    const current = cases[0] as unknown as DunningCase | undefined
    const created = current?.created_at ? new Date(current.created_at).getTime() : NaN
    if (!current || current.subscription_id !== subscription.id || current.renewal_cycle_id !== cycle.id ||
      !unresolvedStatuses.includes(current.status) || current.metadata?.origin !== "renewal_payment_failure" ||
      !Number.isFinite(created) || created < Math.max(start, now.getTime() - DAY) || created > now.getTime()) return
    const payload = makePayload(subscription, "Retail Subscription Payment Failed", `retail-subscription:${subscription.id}:payment-failed:${cycle.id}`)
    if (payload) await dispatchServiceEmail(payload, container)
  })
  // The pause job pauses a subscription whose payment retries ended without success.
  await pages("subscription", subscriptionFields, {
    status: "paused", paused_at: { $gte: new Date(Math.max(start, now.getTime() - DAY)), $lte: now },
  }, async (candidate: Subscription) => {
    // Re-read the subscription: the customer may have resumed or canceled since the scan.
    const subscription = await getSubscription(candidate.id)
    if (!subscription || !paymentPausedEligible(subscription, start, now.getTime())) return
    const payload = makePayload(subscription, PAYMENT_PAUSED_METRIC, paymentPausedKey(subscription))
    if (payload) await dispatchServiceEmail(payload, container)
  })
  await pages("renewal_cycle", ["id", "subscription_id", "scheduled_for", "status", "approval_required", "approval_status"], {
    status: "scheduled", scheduled_for: { $gt: now, $lte: new Date(now.getTime() + 3 * DAY) },
  }, async (candidate: Cycle) => {
    // Fetch the current cycle and subscription again immediately before dispatch.
    const { data } = await query.graph({ entity: "renewal_cycle", fields: ["id", "subscription_id", "scheduled_for", "status", "approval_required", "approval_status"], filters: { id: candidate.id } })
    const cycle = data[0] as unknown as Cycle | undefined
    if (!cycle) return
    const subscription = await getSubscription(cycle.subscription_id)
    if (!subscription || !subscription.started_at || new Date(subscription.started_at).getTime() < start || !reminderEligible(subscription, cycle, new Date())) return
    const payload = makePayload(subscription, "Retail Subscription Reminder", `retail-subscription:${subscription.id}:reminder:${cycle.id}`, cycle.scheduled_for)
    if (payload) await dispatchServiceEmail(payload, container)
  })
}

/**
 * An order with one subscription sends today's email and key. Two or more send
 * one order-scoped email, and retries reuse the order key. If a single email
 * already went out before a retry added another subscription, the rest send
 * their own single email, so each is announced once and none is missed.
 */
async function sendStartedNotice(container: MedusaContainer, subscription: Subscription): Promise<void> {
  const group = await loadStartedGroup(container, subscription)
  const plan = startedNotice(subscription, group.members, group.orderId)
  const alreadySplit = plan?.scope === "order" && (await anySingleStartedSent(container, group.members))
  const notice = alreadySplit ? startedNotice(subscription, [subscription], null) : plan
  if (notice) await dispatchServiceEmail(notice.payload, container)
}

async function anySingleStartedSent(container: MedusaContainer, members: Subscription[]): Promise<boolean> {
  const notifications = container.resolve(Modules.NOTIFICATION) as {
    listNotifications(filters: Record<string, unknown>): Promise<{ status?: string }[]>
  }
  for (const member of members) {
    const [previous] = await notifications.listNotifications({ resource_id: `guirui-email:${startedKey(member.id)}` })
    if (previous?.status === "success") return true
  }
  return false
}

export const config = { name: "retail-subscription-notices", schedule: "*/15 * * * *" }
