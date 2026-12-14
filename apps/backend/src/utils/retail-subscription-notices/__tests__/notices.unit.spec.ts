import { activityNotice, makePayload, reminderEligible, startedNotice, type Subscription, type Cycle } from "../notices"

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

describe("started notices", () => {
  const base: Subscription = { ...subscription, id: "sub_1", reference: "SUB-X", variant_id: "var_1", renewal_price: 14, currency_code: "usd" }
  const sibling: Subscription = { ...base, id: "sub_2", reference: "SUB-X-2", variant_id: "var_2", renewal_price: 21 }

  it("keeps today's payload and key for a single subscription", () => {
    const notice = startedNotice(base, [base], "order_1")
    expect(notice?.scope).toBe("single")
    expect(notice?.payload.uniqueId).toBe("retail-subscription:sub_1:started")
    expect(notice?.payload.metricName).toBe("Retail Subscription Started")
    expect(notice?.payload.properties).toMatchObject({ Product: "Matcha", Frequency: "Every 4 weeks", RenewalDate: "2026-12-06" })
  })

  it("builds one order-scoped payload listing every subscription", () => {
    const notice = startedNotice(base, [base, sibling], "order_1")
    expect(notice?.scope).toBe("order")
    expect(notice?.payload.uniqueId).toBe("retail-subscription:order:order_1:started")
    expect(notice?.payload.metricName).toBe("Retail Subscriptions Started")
    expect(notice?.payload.properties.Subscriptions).toEqual([
      expect.objectContaining({ Reference: "SUB-X", Product: "Matcha", Frequency: "Every 4 weeks", RenewalDate: "2026-12-06" }),
      expect.objectContaining({ Reference: "SUB-X-2", RenewalDate: "2026-12-06" }),
    ])
  })

  it("never uses a per-subscription key for a grouped order", () => {
    const notice = startedNotice(base, [base, sibling], "order_1")
    const keys = [notice?.payload.uniqueId]
    expect(keys).not.toContain("retail-subscription:sub_1:started")
    expect(keys).not.toContain("retail-subscription:sub_2:started")
  })

  it("falls back to the single email without a starting order", () => {
    const notice = startedNotice(base, [base, sibling], null)
    expect(notice?.scope).toBe("single")
    expect(notice?.payload.uniqueId).toBe("retail-subscription:sub_1:started")
  })
})
