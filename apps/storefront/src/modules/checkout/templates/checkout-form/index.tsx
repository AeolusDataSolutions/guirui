import { listCartShippingMethods } from "@lib/data/fulfillment"
import { paymentInfoMap } from "@lib/constants"
import { listCartPaymentMethods } from "@lib/data/payment"
import { HttpTypes } from "@medusajs/types"
import type { SubscriptionOffer } from "@lib/util/subscription-types"
import Addresses from "@modules/checkout/components/addresses"
import Payment from "@modules/checkout/components/payment"
import Review from "@modules/checkout/components/review"
import Shipping from "@modules/checkout/components/shipping"

export default async function CheckoutForm({
  cart,
  customer,
  subscriptionOffer = null,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
  subscriptionOffer?: SubscriptionOffer | null
}) {
  if (!cart) {
    return null
  }

  const shippingMethods = await listCartShippingMethods(cart.id)
  // Only offer providers the storefront knows how to label and render, so a
  // provider enabled by mistake in the admin never shows up as a raw id.
  const paymentMethods = (
    await listCartPaymentMethods(cart.region?.id ?? "")
  )?.filter((method) => method.id in paymentInfoMap)

  if (!shippingMethods || !paymentMethods) {
    return null
  }

  return (
    <div className="w-full flex flex-col gap-y-12 small:gap-y-16 bg-paper text-ink">
      <Addresses cart={cart} customer={customer} />

      <Shipping cart={cart} availableShippingMethods={shippingMethods} />

      <Payment cart={cart} availablePaymentMethods={paymentMethods} />

      <Review cart={cart} subscriptionOffer={subscriptionOffer} />
    </div>
  )
}
