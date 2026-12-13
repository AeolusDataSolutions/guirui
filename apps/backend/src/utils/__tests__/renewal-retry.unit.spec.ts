import { RENEWAL_MAX_ATTEMPTS, isRenewalDueForRetry, renewalNextRetryAt } from "../renewal-retry"

const failedAt = new Date("2026-12-12T00:00:00Z")
const failed = (attempt_count: number, extra = {}) => ({ status: "failed", attempt_count, processed_at: failedAt, generated_order_id: null, ...extra })
const after = (hours: number) => new Date(failedAt.getTime() + hours * 3_600_000)

describe("renewal retry policy", () => {
  it("always runs a renewal that has not failed yet", () => {
    expect(isRenewalDueForRetry({ status: "scheduled", attempt_count: 0 }, failedAt)).toBe(true)
  })

  it.each([[1, 1], [2, 6], [3, 24], [4, 48], [5, 72]])("after try %i waits %i hours", (attempts, hours) => {
    expect(renewalNextRetryAt(failed(attempts))).toEqual(after(hours))
    expect(isRenewalDueForRetry(failed(attempts), after(hours - 0.1))).toBe(false)
    expect(isRenewalDueForRetry(failed(attempts), after(hours))).toBe(true)
  })

  it("stops after the last try", () => {
    expect(RENEWAL_MAX_ATTEMPTS).toBe(6)
    expect(renewalNextRetryAt(failed(6))).toBeNull()
    expect(isRenewalDueForRetry(failed(6), after(10_000))).toBe(false)
  })

  it("never re-runs a failed renewal that already owns an order", () => {
    expect(isRenewalDueForRetry(failed(1, { generated_order_id: "order_1" }), after(100))).toBe(false)
  })

  it("reads dates that arrive as text", () => {
    expect(isRenewalDueForRetry(failed(1, { processed_at: failedAt.toISOString() }), after(0.5))).toBe(false)
  })
})
