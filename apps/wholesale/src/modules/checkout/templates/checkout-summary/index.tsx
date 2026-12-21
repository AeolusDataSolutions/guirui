import { retrieveCartCustomer } from "@/lib/data/customer"
import { companyAccess } from "@/lib/util/company-status"
import { canRepeat } from "@/lib/util/standing-order"
import ItemsPreviewTemplate from "@/modules/cart/templates/preview"
import CheckoutTotals from "@/modules/checkout/components/checkout-totals"
import PromotionCode from "@/modules/checkout/components/promotion-code"
import Review from "@/modules/checkout/components/review"
import Divider from "@/modules/common/components/divider"
import FaireDirectLink from "@/modules/common/components/faire-direct-link"
import Container from "@/modules/common/components/panel"
import RepeatOrder from "@/modules/standing-orders/components/repeat-order"
import { B2BCart } from "@/types"

const CheckoutSummary = async ({ cart }: { cart: B2BCart }) => {
  const customer = await retrieveCartCustomer()

  return (
    <Container className="h-fit w-full flex flex-col border-0 bg-paper-deep p-6 small:sticky small:top-24 small:p-8">
      <ItemsPreviewTemplate
        items={cart?.items}
        access="approved"
        currencyCode={cart.currency_code}
      />
      <Divider className="my-2" />
      <CheckoutTotals cartOrOrder={cart} />
      <PromotionCode cart={cart} />
      {canRepeat(cart, companyAccess(customer)) && (
        <>
          <Divider className="my-2" />
          <RepeatOrder cart={cart} />
        </>
      )}
      <Divider className="my-2" />
      <Review cart={cart} customer={customer} />
      <FaireDirectLink className="mt-4" />
    </Container>
  )
}

export default CheckoutSummary
