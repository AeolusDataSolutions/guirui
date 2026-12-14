/**
 * Queue handling for split checkouts (see splitMixedSubscriptionCart): the
 * cookie holds the carts still to check out behind the active one.
 */

/**
 * After `completedCartId` was checked out: the next cart to make active and
 * the carts that stay queued. The completed id is dropped wherever it sits;
 * an id that is not queued just advances the queue by one, like a pop.
 */
export function advancePendingQueue(
  queue: readonly string[],
  completedCartId: string
): { nextCartId: string | null; rest: string[] } {
  const remaining = queue.filter((id) => id !== completedCartId)
  const [nextCartId, ...rest] = remaining
  return { nextCartId: nextCartId ?? null, rest }
}

type PendingCartLike = {
  id: string
  completed_at?: string | Date | null
  items?: unknown[] | null
}

/** Carts that really still need checkout: exist, open, with items, not the current order's. */
export function keepLivePendingCarts<T extends PendingCartLike>(
  carts: ReadonlyArray<T | null | undefined>,
  currentCartId?: string | null
): T[] {
  return carts.filter(
    (cart): cart is T =>
      !!cart &&
      cart.id !== currentCartId &&
      !cart.completed_at &&
      (cart.items?.length ?? 0) > 0
  )
}
