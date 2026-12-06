import type { EmailEventPayload } from "../../email/payload"
import { storefrontUrl } from "../order-links"
import { retailSubscriptionSkus } from "../retail-subscription-skus"

export type Subscription = {
  id: string
  status: string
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
  product_snapshot?: { sku?: string; product_title?: string } | null
  customer_snapshot?: { email?: string; first_name?: string } | null
  shipping_address?: { country_code?: string } | null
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

export function activityNotice(a: Activity, s: Subscription): { metric: string; key: string } | undefined {
  if (!isPilot(s)) return undefined
  if (a.event_type === "subscription.created" && s.status === "active" && !s.paused_at && !s.cancelled_at && !s.cancel_effective_at) return { metric: "Retail Subscription Started", key: `retail-subscription:${s.id}:started` }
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
    properties: { AccountURL: accountUrl, Product: s.product_snapshot?.product_title, Frequency: s.frequency_value && s.frequency_interval ? `Every ${s.frequency_value} ${s.frequency_interval}${s.frequency_value === 1 ? "" : "s"}` : undefined, RenewalDate: due ? new Date(due).toISOString().slice(0, 10) : undefined },
  }
}
