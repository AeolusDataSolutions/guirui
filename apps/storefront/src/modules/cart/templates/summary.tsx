"use client"

import CartTotals from "@modules/common/components/cart-totals"
import { Eyebrow } from "@modules/common/components/label"
import DiscountCode from "@modules/checkout/components/discount-code"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"
import {
  getCartDiscountLabel,
  validateSubscriptionCart,
} from "@lib/util/subscriptions"

type SummaryProps = {
  cart: HttpTypes.StoreCart
  pendingReferralCode?: string | null
}

function getCheckoutStep(cart: HttpTypes.StoreCart) {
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
  // An invalid subscription cart (mixed items, quantity above one) cannot be
  // checked out; the note beside the items says why.
  const blocked = validateSubscriptionCart(cart) !== null

  return (
    <div className="flex flex-col gap-y-5">
      <div className="flex flex-col gap-1 pb-4 border-b border-mist">
        <Eyebrow>Order Overview</Eyebrow>
        <h2 className="editorial-heading text-storefront-mobile-heading small:text-storefront-section">Summary</h2>
      </div>
      <DiscountCode cart={cart} pendingReferralCode={pendingReferralCode} />
      <div className="h-px w-full bg-mist" />
      <CartTotals totals={cart} discountLabel={getCartDiscountLabel(cart)} />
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
