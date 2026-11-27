import { getFaireUrl } from "@/lib/util/faire-url"
import { getTranslations } from "next-intl/server"
import { retrieveCustomer } from "@/lib/data/customer"
import ItemsPreviewTemplate from "@/modules/cart/templates/preview"
import CheckoutTotals from "@/modules/checkout/components/checkout-totals"
import PromotionCode from "@/modules/checkout/components/promotion-code"
import Review from "@/modules/checkout/components/review"
import Divider from "@/modules/common/components/divider"
import { B2BCart } from "@/types"
import { Container } from "@medusajs/ui"

const CheckoutSummary = async ({ cart }: { cart: B2BCart }) => {
  const [customer, t] = await Promise.all([
    retrieveCustomer(),
    getTranslations("Layout"),
  ])
  const faireUrl = getFaireUrl()

  return (
    <Container className="sticky top-2 h-fit w-full flex flex-col small:mt-10">
      <ItemsPreviewTemplate
        items={cart?.items}
        access="approved"
        currencyCode={cart.currency_code}
      />
      <Divider className="my-2" />
      <CheckoutTotals cartOrOrder={cart} />
      <PromotionCode cart={cart} />
      <Divider className="my-2" />
      <Review cart={cart} customer={customer} />
      {faireUrl && (
        <a href={faireUrl} className="mt-4 text-sm underline">
          {t("faire")}
        </a>
      )}
    </Container>
  )
}

export default CheckoutSummary
