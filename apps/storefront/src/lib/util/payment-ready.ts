import { isStripeLike } from "@lib/constants"

type CartLike = {
  total?: number | null
  gift_cards?: unknown[] | null
  payment_collection?: {
    payment_sessions?: { provider_id?: string | null; status?: string | null }[] | null
  } | null
}

export const isPaidByGiftCard = (cart: CartLike | null | undefined): boolean =>
  !!cart?.gift_cards && cart.gift_cards.length > 0 && cart.total === 0

/**
 * Whether the Payment step is done. Stripe-like methods have no session until
 * Place Order, so they count once the shopper confirmed the entered details
 * (in memory); other methods (the manual test provider) need their session.
 */
export const isPaymentStepReady = ({
  cart,
  selectedProviderId,
  detailsConfirmed,
}: {
  cart: CartLike | null | undefined
  selectedProviderId: string
  detailsConfirmed: boolean
}): boolean => {
  if (isPaidByGiftCard(cart)) {
    return true
  }
  if (!selectedProviderId) {
    return false
  }
  if (isStripeLike(selectedProviderId)) {
    return detailsConfirmed
  }
  return !!cart?.payment_collection?.payment_sessions?.some(
    (session) =>
      session.status === "pending" && session.provider_id === selectedProviderId
  )
}
