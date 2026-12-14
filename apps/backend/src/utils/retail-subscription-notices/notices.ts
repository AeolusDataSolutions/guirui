import type { EmailEventPayload } from "../../email/payload"
import { storefrontUrl } from "../order-links"
import { isPaymentPause } from "../payment-pause-reason"
import { retailSubscriptionSkus } from "../retail-subscription-skus"

export type Subscription = {
  id: string
  reference?: string | null
  status: string
  variant_id?: string | null
  created_at?: string | Date | null
  started_at?: string | Date | null
  next_renewal_at?: string | Date | null
  cancel_effective_at?: string | Date | null
  cancelled_at?: string | Date | null
  paused_at?: string | Date | null
  skip_next_cycle?: boolean
  is_trial?: boolean
  trial_ends_at?: string | Date | null
  frequency_value?: number
  frequency_interval?: string
  product_snapshot?: { sku?: string; product_title?: string; variant_title?: string } | null
  customer_snapshot?: { email?: string; first_name?: string } | null
  shipping_address?: { country_code?: string } | null
  pricing_snapshot?: { discount_type?: string | null; discount_value?: number | string | null } | null
  /** Filled by the job from the renewal variant's price; used only by the combined email. */
  renewal_price?: number | null
  currency_code?: string | null
  metadata?: Record<string, unknown> | null
}
export type Cycle = { id: string; subscription_id: string; scheduled_for: string | Date; status: string; approval_required?: boolean; approval_status?: string | null }
export type Activity = { id: string; subscription_id: string; event_type: string; created_at: string | Date; metadata?: Record<string, unknown> | null; new_state?: Record<string, unknown> | null }
const DAY = 86_400_000
const time = (value: string | Date | null | undefined) => value ? new Date(value).getTime() : NaN
export const isPilot = (s: Subscription) => retailSubscriptionSkus.has(s.product_snapshot?.sku ?? "")

// Staging default: send within three days, but never after the charge is due.
export function reminderEligible(s: Subscription, c: Cycle, now: Date): boolean {
  const due = time(c.scheduled_for)
  const next = time(s.next_renewal_at)
  return isPilot(s) && s.status === "active" && !s.paused_at && !s.cancelled_at && !s.cancel_effective_at && !s.skip_next_cycle &&
    c.status === "scheduled" && c.subscription_id === s.id && (!c.approval_required || c.approval_status === "approved") &&
    (!s.is_trial || (Number.isFinite(time(s.trial_ends_at)) && time(s.trial_ends_at) <= due)) &&
    due === next && due > now.getTime() && due <= now.getTime() + 3 * DAY
}

export const PAYMENT_PAUSED_METRIC = "Retail Subscription Paused"

/** One email per pause: the key carries the time the pause began. */
export const paymentPausedKey = (s: Subscription) => `retail-subscription:${s.id}:payment-paused:${new Date(s.paused_at as string | Date).toISOString()}`

/** Whether a subscription is paused for a failed payment, inside the notice window, and still wanted by the customer. */
export function paymentPausedEligible(s: Subscription, start: number, now: number): boolean {
  const pausedAt = time(s.paused_at)
  const started = time(s.started_at)
  return isPilot(s) && s.status === "paused" && isPaymentPause(s.metadata) && !s.cancelled_at && !s.cancel_effective_at &&
    Number.isFinite(started) && started >= start &&
    Number.isFinite(pausedAt) && pausedAt >= Math.max(start, now - DAY) && pausedAt <= now
}

export function activityNotice(a: Activity, s: Subscription): { metric: string; key: string } | undefined {
  if (!isPilot(s)) return undefined
  if (a.event_type === "subscription.created" && startedEligible(s)) return { metric: STARTED_METRIC, key: startedKey(s.id) }
  if ((s.cancelled_at || s.cancel_effective_at || s.status === "cancelled") && (a.event_type === "subscription.canceled" || (a.event_type === "cancellation.finalized" && a.new_state?.final_outcome === "canceled"))) {
    return { metric: "Retail Subscription Canceled", key: `retail-subscription:${s.id}:canceled` }
  }
  return undefined
}

export function makePayload(s: Subscription, metric: string, key: string, due?: string | Date): EmailEventPayload | undefined {
  const email = s.customer_snapshot?.email
  if (!email || !isPilot(s)) return undefined
  let accountUrl: string | undefined
  try { accountUrl = storefrontUrl("/account/subscriptions", s.shipping_address?.country_code) } catch { /* Omit unavailable link. */ }
  return {
    metricName: metric, uniqueId: key, profile: { email, first_name: s.customer_snapshot?.first_name },
    properties: { AccountURL: accountUrl, Product: s.product_snapshot?.product_title, Frequency: cadenceOf(s), RenewalDate: isoDay(due) },
  }
}

export const STARTED_METRIC = "Retail Subscription Started"
export const STARTED_GROUP_METRIC = "Retail Subscriptions Started"

export const startedKey = (subscriptionId: string) => `retail-subscription:${subscriptionId}:started`
/** One key per order: a retry that adds a subscription reuses it, so no second full email. */
export const startedGroupKey = (orderId: string) => `retail-subscription:order:${orderId}:started`

export function startedEligible(s: Subscription): boolean {
  return isPilot(s) && s.status === "active" && !s.paused_at && !s.cancelled_at && !s.cancel_effective_at
}

export type StartedNotice = { payload: EmailEventPayload; scope: "single" | "order" }

function isoDay(value?: string | Date | null): string | undefined {
  if (!value) return undefined
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : undefined
}

function cadenceOf(s: Subscription): string | undefined {
  return s.frequency_value && s.frequency_interval
    ? `Every ${s.frequency_value} ${s.frequency_interval}${s.frequency_value === 1 ? "" : "s"}`
    : undefined
}

function money(value: number | null | undefined, currency: string | null | undefined): string | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined
  const code = (currency ?? "").trim().toUpperCase()
  if (!/^[A-Z]{3}$/.test(code)) return undefined
  return new Intl.NumberFormat("en", { style: "currency", currency: code, currencyDisplay: "code" }).format(value)
}

function startedItem(s: Subscription) {
  return {
    Reference: s.reference ?? undefined,
    Product: s.product_snapshot?.product_title,
    Variant: s.product_snapshot?.variant_title,
    Frequency: cadenceOf(s),
    RenewalPrice: money(s.renewal_price, s.currency_code),
    RenewalDate: isoDay(s.next_renewal_at),
  }
}

/**
 * One subscription keeps today's email and key unchanged. Two or more started
 * by the same order become one order-scoped email, so the per-subscription keys
 * are never sent for that order at all.
 */
export function startedNotice(
  subscription: Subscription,
  members: Subscription[],
  orderId: string | null,
): StartedNotice | undefined {
  const eligible = Array.from(new Map(members.filter(startedEligible).map((s) => [s.id, s])).values())
  const group = eligible.some((s) => s.id === subscription.id) ? eligible : []
  if (!orderId || group.length < 2) {
    const payload = makePayload(subscription, STARTED_METRIC, startedKey(subscription.id), subscription.next_renewal_at ?? undefined)
    return payload ? { payload, scope: "single" } : undefined
  }
  const sender = group.find((s) => s.customer_snapshot?.email) ?? subscription
  const email = sender.customer_snapshot?.email
  if (!email) return undefined
  let accountUrl: string | undefined
  try { accountUrl = storefrontUrl("/account/subscriptions", sender.shipping_address?.country_code) } catch { /* Omit unavailable link. */ }
  return {
    scope: "order",
    payload: {
      metricName: STARTED_GROUP_METRIC,
      uniqueId: startedGroupKey(orderId),
      profile: { email, first_name: sender.customer_snapshot?.first_name },
      properties: { AccountURL: accountUrl, Subscriptions: group.map(startedItem) },
    },
  }
}
