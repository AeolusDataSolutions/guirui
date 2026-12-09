/**
 * A cart without a customer is a guest cart: the cart id is the only capability
 * the shopper holds, so anyone with it may mutate it (Medusa's default model).
 * Once a cart belongs to a customer, every write must carry that customer's
 * token: an id alone is no longer enough, and another signed-in shopper must
 * not be able to touch it.
 */
export const isCartWriteAllowed = ({
  cartCustomerId,
  actorId,
}: {
  cartCustomerId: string | null | undefined
  actorId: string | null | undefined
}): boolean => {
  if (!cartCustomerId) {
    return true
  }

  return Boolean(actorId) && actorId === cartCustomerId
}
