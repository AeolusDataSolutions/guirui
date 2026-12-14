"use client"

import CartTotals from "@modules/common/components/cart-totals"
import DiscountCode from "@modules/checkout/components/discount-code"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"
import {
  getCartDiscountLabel,
  isMixedSubscriptionCheckoutEnabled,
  planSubscriptionSplit,
  validateSubscriptionCart,
} from "@lib/util/subscriptions"

type SummaryProps = {
  cart: HttpTypes.StoreCart
  pendingReferralCode?: string | null
}

function getCheckoutStep(cart: HttpTypes.StoreCart) {
  // A mixed/multiple-subscription cart separates at the address step, so
  // checkout must start there even when the address is already saved. The
  // flagged single checkout keeps the normal step order.
  if (
    planSubscriptionSplit(cart.items).needsSplit &&
    !isMixedSubscriptionCheckoutEnabled()
  ) {
    return "address"
  }

  if (!cart?.shipping_address?.address_1 || !cart.email) {
    return "address"
  } else if (cart?.shipping_methods?.length === 0) {
    return "delivery"
  } else {
    return "payment"
  }
}

const Summary = ({ cart, pendingReferralCode }: SummaryProps) => {
  const step = getCheckoutStep(cart)
  // Mixed/multiple-subscription carts are not blocked: they route to the
  // address step (see getCheckoutStep) where the split runs. With the single
  // checkout flag on, the cart does not split and a real issue blocks it.
  const issue = validateSubscriptionCart(cart)
  const splitAtAddress =
    planSubscriptionSplit(cart.items).needsSplit &&
    !isMixedSubscriptionCheckoutEnabled()
  const blocked = issue !== null && !splitAtAddress

  return (
    <div className="flex flex-col gap-y-5">
      <div className="flex flex-col gap-1 pb-4 border-b border-mist">
        <h2 className="editorial-heading text-storefront-mobile-heading small:text-storefront-section">Summary</h2>
      </div>
      <DiscountCode cart={cart} pendingReferralCode={pendingReferralCode} />
      <div className="h-px w-full bg-mist" />
      <CartTotals totals={cart} discountLabel={getCartDiscountLabel(cart)} variant="compact" />
      {blocked ? (
        <button
          type="button"
          className="btn-ink w-full cursor-not-allowed"
          disabled
          data-testid="checkout-button"
        >
          Go to checkout
        </button>
      ) : (
        <LocalizedClientLink
          href={"/checkout?step=" + step}
          className="btn-ink w-full"
          data-testid="checkout-button"
        >
          Go to checkout
        </LocalizedClientLink>
      )}
    </div>
  )
}

export default Summary
