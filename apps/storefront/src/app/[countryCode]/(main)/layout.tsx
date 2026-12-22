import { Metadata } from "next"

import { alignCartToCountry, listCartOptions, retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import { getBaseURL } from "@lib/util/env"
import { StoreCartShippingOption } from "@medusajs/types"
import CurrencySwitchNotice from "@modules/common/components/currency-switch-notice"
import CartMismatchBanner from "@modules/layout/components/cart-mismatch-banner"
import Footer from "@modules/layout/templates/footer"
import Nav from "@modules/layout/templates/nav"
import FreeShippingPriceNudge from "@modules/shipping/components/free-shipping-price-nudge"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

export default async function PageLayout(props: {
  children: React.ReactNode
  params?: Promise<{ countryCode: string }>
}) {
  const resolvedParams = props.params ? await props.params : undefined
  const countryCode = resolvedParams?.countryCode
  const [customer, initialCart] = await Promise.all([retrieveCustomer(), retrieveCart()])
  // Keep the cart in the currency of the page's country, so a Canadian page
  // never shows a US cart. The aligned cart is passed to the page below.
  const { cart, switchedFrom } = countryCode && initialCart
    ? await alignCartToCountry(initialCart, countryCode)
    : { cart: initialCart, switchedFrom: null }
  let shippingOptions: StoreCartShippingOption[] = []

  if (cart?.items?.length) {
    const { shipping_options } = await listCartOptions()

    shippingOptions = shipping_options
  }

  return (
    <>
      <Nav countryCode={countryCode} />
      <CurrencySwitchNotice fromCurrency={switchedFrom} toCurrency={cart?.currency_code} />
      {customer && cart && (
        <CartMismatchBanner customer={customer} cart={cart} />
      )}

      {cart && (
        <FreeShippingPriceNudge
          variant="popup"
          cart={cart}
          shippingOptions={shippingOptions}
        />
      )}
      <main id="main-content" tabIndex={-1} className="relative scroll-mt-24">
        {props.children}
      </main>
      <Footer countryCode={countryCode} />
    </>
  )
}
