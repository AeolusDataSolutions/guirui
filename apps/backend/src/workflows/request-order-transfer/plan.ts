export type TransferRejection = "not-found" | "already-yours"

export type TransferFacts = {
  callerId: string
  /** The signed-in customer's account email, or null when it can't be read. */
  accountEmail: string | null
  /** The order with the typed number, or null when none exists. */
  order: {
    email?: string | null
    status?: string | null
    customerId?: string | null
    isWholesale: boolean
  } | null
  /** The customer record the order currently belongs to, if any. */
  owner: { id: string; hasAccount: boolean } | null
}

export type TransferPlan =
  | { action: "request" }
  | { action: "reject"; reason: TransferRejection }

const normalize = (value: string) => value.trim().toLowerCase()

/**
 * Decides whether the signed-in customer may ask for a transfer of the order
 * they named by number.
 *
 * Order numbers are sequential, so the order email matching the caller's own
 * account email is what proves the order is theirs. Every failure of that proof, and every order that
 * could never be transferred, answers "not-found" so the route does not say
 * which half of the pair was wrong. Only an order that matches the email and
 * already belongs to the caller gets its own answer.
 */
export function planOrderTransfer(facts: TransferFacts): TransferPlan {
  const { order, owner, callerId, accountEmail } = facts

  if (
    !order ||
    order.isWholesale ||
    !order.email ||
    !accountEmail ||
    normalize(order.email) !== normalize(accountEmail)
  ) {
    return { action: "reject", reason: "not-found" }
  }

  if (order.customerId === callerId) {
    return { action: "reject", reason: "already-yours" }
  }

  // Another registered account owns it, or it is canceled: nothing to hand over.
  if (owner?.hasAccount || order.status === "canceled") {
    return { action: "reject", reason: "not-found" }
  }

  return { action: "request" }
}
