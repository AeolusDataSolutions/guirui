import { toCents } from "./payload"
import type { QuoteRate } from "./payload"

/** The rate with the lowest amount. The first one wins a tie. Undefined for none. */
export function cheapestRate(rates: readonly QuoteRate[]): QuoteRate | undefined {
  let best: QuoteRate | undefined
  for (const rate of rates) {
    const cents = toCents(rate.amount_cad)
    if (!Number.isFinite(cents)) continue
    if (!best || cents < toCents(best.amount_cad)) best = rate
  }
  return best
}
