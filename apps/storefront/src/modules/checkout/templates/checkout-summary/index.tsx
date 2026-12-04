import ItemsPreviewTemplate from "@modules/cart/templates/preview"
import DiscountCode from "@modules/checkout/components/discount-code"
import { EditorialDivider } from "@modules/checkout/components/editorial-controls"
import CartTotals from "@modules/common/components/cart-totals"
import ShippingPriceNudge from "@modules/shipping/components/free-shipping-price-nudge"
import { HttpTypes } from "@medusajs/types"
import { getCartDiscountLabel } from "@lib/util/subscriptions"

const CheckoutSummary = ({
  cart,
  pendingReferralCode,
  shippingOptions = [],
}: {
  cart: HttpTypes.StoreCart
  shippingOptions?: HttpTypes.StoreCartShippingOption[]
  pendingReferralCode?: string | null
}) => {
  return (
    <aside
      aria-label="Order summary"
      className="small:sticky small:top-8 flex flex-col gap-y-6 h-fit"
    >
      <div className="w-full bg-paper-deep p-5 small:p-6 flex flex-col">
        <h2 className="editorial-heading text-ink text-storefront-mobile-heading small:text-storefront-section">
          In your cart
        </h2>
        <EditorialDivider className="my-5" />
        <ItemsPreviewTemplate cart={cart} />
        <div className="my-4">
          <DiscountCode cart={cart} pendingReferralCode={pendingReferralCode} />
        </div>
        <EditorialDivider className="my-4" />
        <ShippingPriceNudge
          variant="inline"
          cart={cart}
          shippingOptions={shippingOptions}
          className="mb-5"
        />
        <CartTotals totals={cart} discountLabel={getCartDiscountLabel(cart)} />
      </div>
    </aside>
  )
}

export default CheckoutSummary
