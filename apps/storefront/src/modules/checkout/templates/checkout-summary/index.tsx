import { Heading } from "@modules/common/components/ui"

import ItemsPreviewTemplate from "@modules/cart/templates/preview"
import DiscountCode from "@modules/checkout/components/discount-code"
import CartTotals from "@modules/common/components/cart-totals"
import Divider from "@modules/common/components/divider"
import { HttpTypes } from "@medusajs/types"
import { getCartDiscountLabel } from "@lib/util/subscriptions"

const CheckoutSummary = ({ cart }: { cart: HttpTypes.StoreCart }) => {
  return (
    <div className="sticky top-0 flex flex-col gap-y-8 py-8 small:py-0">
      <div className="w-full bg-ui-bg-base flex flex-col">
        <Divider className="my-6 small:hidden" />
        <Heading
          level="h2"
          className="flex flex-row text-3xl-regular items-baseline"
        >
          In your Cart
        </Heading>
        <Divider className="my-6" />
        <ItemsPreviewTemplate cart={cart} />
        <div className="my-4">
          <DiscountCode cart={cart} />
        </div>
        <Divider className="my-4" />
        <CartTotals totals={cart} discountLabel={getCartDiscountLabel(cart)} />
      </div>
    </div>
  )
}

export default CheckoutSummary
