import { activityNotice, makePayload, reminderEligible, type Subscription, type Cycle } from "../notices"

const now = new Date("2026-12-04T00:00:00Z")
const subscription: Subscription = { id: "sub_1", status: "active", next_renewal_at: "2026-12-06T00:00:00Z", product_snapshot: { sku: "GR-CM-R30", product_title: "Matcha" }, customer_snapshot: { email: "buyer@example.com" }, frequency_value: 4, frequency_interval: "week" }
const cycle: Cycle = { id: "cyc_1", subscription_id: "sub_1", scheduled_for: "2026-12-06T00:00:00Z", status: "scheduled" }

describe("retail refill notices", () => {
  it("sends reminders only during the three-day window for the current eligible cycle", () => {
    expect(reminderEligible(subscription, cycle, now)).toBe(true)
    expect(reminderEligible(subscription, { ...cycle, scheduled_for: "2026-12-08T00:00:00Z" }, now)).toBe(false)
    expect(reminderEligible(subscription, { ...cycle, status: "failed" }, now)).toBe(false)
    expect(reminderEligible(subscription, { ...cycle, approval_required: true, approval_status: "pending" }, now)).toBe(false)
    expect(reminderEligible({ ...subscription, is_trial: true }, cycle, now)).toBe(false)
    expect(reminderEligible({ ...subscription, is_trial: true, trial_ends_at: "2026-12-07T00:00:00Z" }, cycle, now)).toBe(false)
    for (const patch of [{ status: "paused" }, { skip_next_cycle: true }, { cancelled_at: now }, { cancel_effective_at: now }, { product_snapshot: { sku: "other" } }]) {
      expect(reminderEligible({ ...subscription, ...patch }, cycle, now)).toBe(false)
    }
  })
  it("deduplicates cancellation paths and payment attempts by cycle", () => {
    const base = { id: "log_1", subscription_id: "sub_1", created_at: now }
    const canceled = { ...subscription, cancelled_at: now }
    expect(activityNotice({ ...base, event_type: "subscription.canceled" }, canceled)?.key).toBe(activityNotice({ ...base, event_type: "cancellation.finalized", new_state: { final_outcome: "canceled" } }, canceled)?.key)
    expect(activityNotice({ ...base, event_type: "renewal.failed" }, subscription)).toBeUndefined()
    expect(activityNotice({ ...base, event_type: "dunning.started", metadata: { renewal_cycle_id: "cyc_1" } }, subscription)).toBeUndefined()
    expect(activityNotice({ ...base, event_type: "subscription.created" }, { ...subscription, paused_at: now })).toBeUndefined()
    expect(activityNotice({ ...base, event_type: "subscription.created" }, { ...subscription, status: "paused" })).toBeUndefined()
  })
  it("includes frequency and the scheduled date without exposing payment errors", () => {
    const payload = makePayload(subscription, "Retail Subscription Started", "id", cycle.scheduled_for)
    expect(payload?.properties).toMatchObject({ Product: "Matcha", Frequency: "Every 4 weeks", RenewalDate: "2026-12-06" })
  })
})
