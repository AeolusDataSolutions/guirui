import { listCartShippingMethods } from "@lib/data/fulfillment"
import { HttpTypes } from "@medusajs/types"
import type {
  SubscriptionOffer,
  SubscriptionRenewalShippingQuote,
} from "@lib/util/subscription-types"
import Addresses from "@modules/checkout/components/addresses"
import Payment from "@modules/checkout/components/payment"
import PaymentWrapper from "@modules/checkout/components/payment-wrapper"
import Review from "@modules/checkout/components/review"
import Shipping from "@modules/checkout/components/shipping"

export default async function CheckoutForm({
  cart,
  customer,
  paymentMethods,
  subscriptionOffers = [],
  subscriptionOffer = null,
  renewalShippingQuote = null,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
  paymentMethods: HttpTypes.StorePaymentProvider[]
  subscriptionOffers?: SubscriptionOffer[]
  subscriptionOffer?: SubscriptionOffer | null
  renewalShippingQuote?: SubscriptionRenewalShippingQuote | null
}) {
  if (!cart) {
    return null
  }

  const shippingMethods = await listCartShippingMethods(cart.id)
  if (!shippingMethods) {
    return null
  }

  return (
    <PaymentWrapper cart={cart} availablePaymentMethods={paymentMethods}>
      <div className="w-full flex flex-col gap-y-12 small:gap-y-16 bg-paper text-ink">
        <Addresses cart={cart} customer={customer} />

        <Shipping cart={cart} availableShippingMethods={shippingMethods} />

        <div className="flex flex-col gap-y-12 small:gap-y-16">
          <Payment cart={cart} availablePaymentMethods={paymentMethods} />

          <Review
            cart={cart}
            subscriptionOffers={subscriptionOffers}
            subscriptionOffer={subscriptionOffer}
            renewalShippingQuote={renewalShippingQuote}
          />
        </div>
      </div>
    </PaymentWrapper>
  )
}
