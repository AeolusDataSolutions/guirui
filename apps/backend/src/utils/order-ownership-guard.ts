/**
 * Medusa serves `GET /store/orders/:id` without auth and treats the order id as
 * the guest's access secret. A guest checkout stores its email as an anonymous
 * customer (`has_account` false), so those orders keep that behaviour.
 *
 * Once an order belongs to a registered customer, a request carrying a
 * customer token has to match that customer, or the answer is the same 404 as
 * an unknown id. Signed-out callers get no access to account-backed orders.
 */
export const isOrderReadAllowed = ({
  orderCustomerId,
  customerHasAccount,
  actorId,
}: {
  orderCustomerId: string | null | undefined
  customerHasAccount: boolean
  actorId: string | null | undefined
}): boolean => {
  if (!orderCustomerId || !customerHasAccount) {
    return true
  }

  return Boolean(actorId) && actorId === orderCustomerId
}
