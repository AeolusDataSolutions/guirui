import { CartProvider } from "@/lib/context/cart-context"
import { retrieveCart } from "@/lib/data/cart"
import { retrieveCustomer } from "@/lib/data/customer"
import { companyAccess } from "@/lib/util/company-status"
import { getFaireUrl } from "@/lib/util/faire-url"
import CartTemplate from "@/modules/cart/templates"
import { getTranslations } from "next-intl/server"
import { redirect } from "next/navigation"

export async function generateMetadata() {
  const t = await getTranslations("Layout")
  return { title: t("cart") }
}

export default async function Cart({
  params,
}: {
  params: Promise<{ countryCode: string }>
}) {
  const [{ countryCode }, customer, cart] = await Promise.all([
    params,
    retrieveCustomer(),
    retrieveCart(),
  ])

  if (companyAccess(customer) === "no_company")
    redirect(`/${countryCode}/apply`)

  return (
    <CartProvider cart={cart}>
      <CartTemplate customer={customer} faireUrl={getFaireUrl()} />
    </CartProvider>
  )
}
