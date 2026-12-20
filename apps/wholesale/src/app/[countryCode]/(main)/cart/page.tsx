import { CartProvider } from "@/lib/context/cart-context"
import { retrieveCart } from "@/lib/data/cart"
import { retrieveCartCustomer } from "@/lib/data/customer"
import { companyAccess } from "@/lib/util/company-status"
import CartTemplate from "@/modules/cart/templates"
import FaireDirectLink from "@/modules/common/components/faire-direct-link"
import { getTranslations } from "next-intl/server"
import { redirect } from "next/navigation"

export async function generateMetadata() {
  const t = await getTranslations("Layout")
  return { title: t("cart"), description: t("emptyCartCheckout") }
}

export default async function Cart({
  params,
}: {
  params: Promise<{ countryCode: string }>
}) {
  const [{ countryCode }, customer, cart] = await Promise.all([
    params,
    retrieveCartCustomer(),
    retrieveCart(),
  ])

  if (companyAccess(customer) === "no_company")
    redirect(`/${countryCode}/apply`)

  return (
    <CartProvider cart={cart}>
      <CartTemplate customer={customer}>
        <FaireDirectLink className="py-4" />
      </CartTemplate>
    </CartProvider>
  )
}
