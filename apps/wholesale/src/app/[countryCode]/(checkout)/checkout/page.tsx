import { isStripeLike } from "@/lib/constants"
import { listCartPaymentMethods } from "@/lib/data/payment"
import { retrieveCart } from "@/lib/data/cart"
import { retrieveCustomer } from "@/lib/data/customer"
import { checkoutStepQuery } from "@/lib/util/checkout-step-query"
import { companyAccess } from "@/lib/util/company-status"
import { getCheckoutStep } from "@/lib/util/get-checkout-step"
import Wrapper from "@/modules/checkout/components/payment-wrapper"
import CheckoutForm from "@/modules/checkout/templates/checkout-form"
import CheckoutSummary from "@/modules/checkout/templates/checkout-summary"
import { B2BCart } from "@/types/global"
import { getTranslations } from "next-intl/server"
import { notFound, redirect } from "next/navigation"

export async function generateMetadata() {
  const t = await getTranslations("Layout")
  return { title: t("checkout") }
}

export default async function Checkout(props: {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const [{ countryCode }, searchParams, customer] = await Promise.all([
    props.params,
    props.searchParams,
    retrieveCustomer(),
  ])
  const access = companyAccess(customer)
  if (access === "no_company") redirect(`/${countryCode}/apply`)
  if (access !== "approved") redirect(`/${countryCode}/account`)
  const cartId = searchParams.cartId as string
  const cart = (await retrieveCart(cartId)) as B2BCart

  if (!cart) {
    return notFound()
  }

  const stepQuery = checkoutStepQuery(searchParams, getCheckoutStep(cart))
  if (stepQuery) redirect(`/${countryCode}/checkout?${stepQuery}`)

  const providers = await listCartPaymentMethods(cart.region_id ?? "")
  const paymentMethods = providers?.filter(({ id }) => isStripeLike(id)) ?? []
  const collection = cart.payment_collection
  const sessions = collection?.payment_sessions?.filter(
    (session) => paymentMethods.some(({ id }) => id === session.provider_id),
  )
  if (searchParams.step === "review" && collection?.payment_sessions?.length && !sessions?.length) {
    redirect(`/${countryCode}/checkout?cartId=${encodeURIComponent(cart.id)}&step=payment`)
  }
  const checkoutCart = collection
    ? { ...cart, payment_collection: { ...collection, payment_sessions: sessions } }
    : cart

  return (
    <Wrapper cart={checkoutCart}>
      <div className="grid grid-cols-1 small:grid-cols-[1fr_416px] content-container items-start gap-x-12 gap-y-12 py-16 small:py-24 h-full medium:gap-x-20">
        <CheckoutForm cart={checkoutCart} customer={customer} paymentMethods={paymentMethods} />
        <div className="relative">
          <CheckoutSummary cart={checkoutCart} />
        </div>
      </div>
    </Wrapper>
  )
}
