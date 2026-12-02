import type { RunItem } from "./run-items"

/** An item as a standing order saves it. `held_amount` is in dollars. */
export type SavedItem = RunItem & {
  held_amount: number | null
  held_until: string | null
}

/**
 * The items to save when a buyer replaces them. A held price is for the held
 * quantity or more:
 * - raising a quantity keeps the held price;
 * - lowering one takes today's price for the new quantity as the held price,
 *   until the same date, so a large quantity's price is never kept for a few;
 * - a new variant is held at today's price until the order's hold ends, and is
 *   not held when the hold has ended.
 *
 * `priceOf` is today's price for a quantity without any hold, or null.
 */
export function heldItems(input: {
  saved: readonly { variant_id: string; quantity: unknown; held_amount?: unknown; held_until?: string | null }[]
  next: readonly RunItem[]
  priceOf: (variantId: string, quantity: number) => number | null
  today: string
}): SavedItem[] {
  const { saved, next, priceOf, today } = input
  const byVariant = new Map(saved.map((item) => [item.variant_id, item]))
  const holdEnds = saved
    .map(({ held_until }) => held_until)
    .filter((until): until is string => Boolean(until))
    .sort()
    .pop()

  return next.map(({ variant_id, quantity }) => {
    const old = byVariant.get(variant_id)
    if (!old) {
      return holdEnds && holdEnds >= today
        ? { variant_id, quantity, held_amount: priceOf(variant_id, quantity), held_until: holdEnds }
        : { variant_id, quantity, held_amount: null, held_until: null }
    }
    const heldAmount = old.held_amount == null ? null : Number(old.held_amount)
    const heldUntil = old.held_until ?? null
    if (heldAmount === null || quantity >= Number(old.quantity)) {
      return { variant_id, quantity, held_amount: heldAmount, held_until: heldUntil }
    }
    return { variant_id, quantity, held_amount: priceOf(variant_id, quantity), held_until: heldUntil }
  })
}
