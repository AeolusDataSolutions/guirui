import { retrieveCart } from "@lib/data/cart"
import { getPendingReferralCode } from "@lib/data/referral"
import { listCartShippingMethods } from "@lib/data/fulfillment"
import { retrieveCustomer } from "@lib/data/customer"
import { getSubscriptionOffer } from "@lib/data/subscriptions"
import {
  describeCartIssue,
  getSubscriptionItems,
  isSubscriptionCart,
  resolveSubscriptionLine,
  validateSubscriptionCart,
} from "@lib/util/subscriptions"
import PaymentWrapper from "@modules/checkout/components/payment-wrapper"
import SubscriptionBlocked from "@modules/checkout/components/subscription-blocked"
import SubscriptionGate from "@modules/checkout/components/subscription-gate"
import CheckoutForm from "@modules/checkout/templates/checkout-form"
import CheckoutSummary from "@modules/checkout/templates/checkout-summary"
import { getBaseURL } from "@lib/util/env"
import TrackStartedCheckout from "@modules/checkout/components/track-started-checkout"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Checkout",
}

export default async function Checkout(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const cart = await retrieveCart()

  if (!cart) {
    return notFound()
  }

  const customer = await retrieveCustomer()
  const shippingOptions = (await listCartShippingMethods(cart.id)) ?? []
  const pendingReferralCode = await getPendingReferralCode(cart)

  // A subscription cart is checked out on its own, by a signed in customer,
  // under the offer it was bought with. Anything else gets a clear stop here
  // rather than a failure at the final step.
  let subscriptionNotice: string | null = null
  let subscriptionOffer = null

  if (isSubscriptionCart(cart)) {
    const issue = validateSubscriptionCart(cart)

    if (issue) {
      subscriptionNotice = describeCartIssue(issue)
    } else if (customer) {
      const productId = getSubscriptionItems(cart.items)[0]?.product_id
      const offer = productId ? await getSubscriptionOffer(productId) : null

      if (resolveSubscriptionLine(cart, offer)) {
        subscriptionOffer = offer
      } else {
        subscriptionNotice =
          "This subscription is not available right now. Remove it from your cart or try again later."
      }
    }
  }

  const needsSignIn =
    isSubscriptionCart(cart) && !customer && !subscriptionNotice

  return (
    <div className="grid grid-cols-1 small:grid-cols-[minmax(0,1fr)_380px] large:grid-cols-[minmax(0,1fr)_416px] content-container gap-12 small:gap-x-12 large:gap-x-20 py-16 small:py-24">
      <h1 className="sr-only">Checkout</h1>
      <TrackStartedCheckout
        cart={cart}
        checkoutUrl={`${getBaseURL()}/${countryCode}/checkout`}
      />
      {subscriptionNotice ? (
        <SubscriptionBlocked message={subscriptionNotice} />
      ) : needsSignIn ? (
        <SubscriptionGate />
      ) : (
        <PaymentWrapper cart={cart}>
          <CheckoutForm
            cart={cart}
            customer={customer}
            subscriptionOffer={subscriptionOffer}
          />
        </PaymentWrapper>
      )}
      <CheckoutSummary
        cart={cart}
        pendingReferralCode={pendingReferralCode}
        shippingOptions={shippingOptions}
      />
    </div>
  )
}
