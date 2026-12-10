/**
 * Medusa records a checkout email as an anonymous customer (`has_account`
 * false) and links the cart to it, so a `customer_id` alone does not mean the
 * shopper signed in. Two cases:
 *
 * - guest customer: the cart id stays the only capability, as before;
 * - registered customer: every write must carry that customer's token, so an
 *   id alone is no longer enough and another shopper cannot touch it.
 */
export const isCartWriteAllowed = ({
  cartCustomerId,
  customerHasAccount,
  actorId,
}: {
  cartCustomerId: string | null | undefined
  customerHasAccount: boolean
  actorId: string | null | undefined
}): boolean => {
  if (!cartCustomerId || !customerHasAccount) {
    return true
  }

  return Boolean(actorId) && actorId === cartCustomerId
}
