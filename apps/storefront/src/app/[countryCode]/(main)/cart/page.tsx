import { logCommerceFailure } from "@lib/util/medusa-error"
import { retrieveAlignedCart } from "@lib/data/aligned-cart"
import { getPendingReferralCode } from "@lib/data/referral"
import { retrieveCustomer } from "@lib/data/customer"
import { getCartSubscriptionOffers } from "@lib/data/subscriptions"
import { isSubscriptionCart } from "@lib/util/subscriptions"
import CartTemplate from "@modules/cart/templates"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Cart",
  description: "View your cart",
}

export default async function Cart({
  params,
}: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await params
  const { cart } = await retrieveAlignedCart(countryCode).catch((error) => {
    logCommerceFailure("cart", error)
    return notFound()
  })

  const [customer, pendingReferralCode, subscriptionOffers] = await Promise.all([
    retrieveCustomer(),
    getPendingReferralCode(cart),
    cart && isSubscriptionCart(cart)
      ? getCartSubscriptionOffers(cart)
      : Promise.resolve([]),
  ])

  return (
    <CartTemplate
      cart={cart}
      customer={customer}
      pendingReferralCode={pendingReferralCode}
      subscriptionOffers={subscriptionOffers}
    />
  )
}
