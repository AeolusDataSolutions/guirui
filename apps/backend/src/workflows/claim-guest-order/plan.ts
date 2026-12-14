/** A guest order can be claimed for this long after it was placed. */
export const CLAIM_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

export type ClaimGuestOrderFacts = {
  now: Date
  claimantId: string
  claimantEmail: string
  /** The cart id the browser presented as proof of having placed the order. */
  claimedCartId: string
  order: {
    id: string
    email?: string | null
    customerId?: string | null
    /** The cart this order was completed from (order-cart link). */
    cartId?: string | null
    createdAt: Date
  } | null
  /** The customer record the order currently belongs to, if any. */
  owner: { id: string; hasAccount: boolean } | null
}

export type ClaimRejection =
  | "not-found"
  | "email-mismatch"
  | "registered-owner"
  | "expired"

export type ClaimGuestOrderPlan =
  | { action: "claim"; fromCustomerId: string | null }
  | { action: "noop" }
  | { action: "reject"; reason: ClaimRejection }

const normalize = (value: string) => value.trim().toLowerCase()

/**
 * Decides whether the authenticated customer may take over a guest order.
 *
 * Possession of the completed cart's id is the proof that this browser placed
 * the order: registering with an email proves nothing about owning it. Every
 * failure of that proof answers "not-found" so the route never confirms that
 * an order id exists. The order's email must still match the account email,
 * and only guest-owned orders move, so a registered account is never stripped
 * of its orders.
 */
export function planClaimGuestOrder(facts: ClaimGuestOrderFacts): ClaimGuestOrderPlan {
  const { order, owner, claimedCartId, claimantId, claimantEmail, now } = facts

  if (!order || !order.cartId || order.cartId !== claimedCartId) {
    return { action: "reject", reason: "not-found" }
  }

  if (order.customerId === claimantId) {
    return { action: "noop" }
  }

  if (!order.email || normalize(order.email) !== normalize(claimantEmail)) {
    return { action: "reject", reason: "email-mismatch" }
  }

  if (owner?.hasAccount) {
    return { action: "reject", reason: "registered-owner" }
  }

  if (now.getTime() - order.createdAt.getTime() > CLAIM_WINDOW_MS) {
    return { action: "reject", reason: "expired" }
  }

  return { action: "claim", fromCustomerId: order.customerId ?? null }
}
