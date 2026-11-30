import { retrieveCart } from "@/lib/data/cart"
import { retrieveCustomer } from "@/lib/data/customer"
import { companyAccess } from "@/lib/util/company-status"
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

  return (
    <Wrapper cart={cart}>
      <div className="grid grid-cols-1 small:grid-cols-[1fr_416px] content-container items-start gap-x-12 gap-y-12 py-16 small:py-24 h-full medium:gap-x-20">
        <CheckoutForm cart={cart} customer={customer} />
        <div className="relative">
          <CheckoutSummary cart={cart} />
        </div>
      </div>
    </Wrapper>
  )
}
