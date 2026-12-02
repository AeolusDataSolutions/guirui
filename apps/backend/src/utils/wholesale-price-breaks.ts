export type PriceBreak = {
  min_quantity: number
  /** Null on the last step, which has no upper limit. */
  max_quantity: number | null
  amount: number
}

/**
 * Quantities at which a price may change: one, every step's minimum, and the
 * first quantity past a step's maximum.
 */
export const breakQuantities = (
  prices: readonly { min_quantity?: unknown; max_quantity?: unknown }[],
): number[] => {
  const starts = prices.flatMap(({ min_quantity, max_quantity }) => [
    ...(min_quantity == null ? [] : [Number(min_quantity)]),
    ...(max_quantity == null ? [] : [Number(max_quantity) + 1]),
  ])
  return [...new Set([1, ...starts])]
    .filter((quantity) => Number.isFinite(quantity) && quantity >= 1)
    .sort((a, b) => a - b)
}

const upperLimit = (next: { quantity: number } | undefined): number | null =>
  next ? next.quantity - 1 : null

/**
 * Turns the price at each quantity into steps, merging neighbours that cost the
 * same. A quantity without a price ends the ladder.
 */
export const toPriceBreaks = (
  prices: readonly { quantity: number; amount: number | null | undefined }[],
): PriceBreak[] => {
  const end = prices.findIndex(({ amount }) => amount == null)
  const priced = end === -1 ? prices : prices.slice(0, end)
  const steps = priced.filter(
    ({ amount }, index) => index === 0 || amount !== priced[index - 1].amount,
  )

  return steps.map(({ quantity, amount }, index) => ({
    min_quantity: quantity,
    max_quantity: upperLimit(steps[index + 1] ?? prices[end]),
    amount: Number(amount),
  }))
}
