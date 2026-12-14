const HOUR = 3_600_000

/** Wait after each failed try: 1 h, 6 h, 1 day, 2 days, 3 days. Then staff take over. */
const RETRY_DELAYS = [1, 6, 24, 48, 72].map((hours) => hours * HOUR)

export const RENEWAL_MAX_ATTEMPTS = RETRY_DELAYS.length + 1

export type RetryableCycle = {
  status: string
  attempt_count?: number | null
  processed_at?: string | Date | null
  generated_order_id?: string | null
}

/** When a renewal that failed before payment runs again, or null once retries have stopped. */
export function renewalNextRetryAt(cycle: RetryableCycle): Date | null {
  const attempts = Math.max(Number(cycle.attempt_count ?? 0), 1)
  if (attempts >= RENEWAL_MAX_ATTEMPTS) return null
  const failedAt = cycle.processed_at ? new Date(cycle.processed_at).getTime() : 0
  return new Date(failedAt + RETRY_DELAYS[attempts - 1])
}

/**
 * Used by the patched Reorder scheduler, which runs every five minutes. Without
 * this, a failing renewal ran again every time, and one that failed after its
 * order existed left another canceled order behind.
 * A failed cycle that owns an order reached payment, so dunning or staff own it.
 */
export function isRenewalDueForRetry(cycle: RetryableCycle, now: Date): boolean {
  if (cycle.status !== "failed") return true
  if (cycle.generated_order_id) return false
  const next = renewalNextRetryAt(cycle)
  return next !== null && next <= now
}
