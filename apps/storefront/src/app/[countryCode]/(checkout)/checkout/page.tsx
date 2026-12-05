import { paymentInfoMap } from "@lib/constants"
import { listCartPaymentMethods } from "@lib/data/payment"
import { retrieveCart } from "@lib/data/cart"
import { getPendingReferralCode } from "@lib/data/referral"
import { listCartShippingMethods } from "@lib/data/fulfillment"
import { retrieveCustomer } from "@lib/data/customer"
import { getSubscriptionOffer } from "@lib/data/subscriptions"
import { isSubscriptionEnrollmentEnabled } from "@lib/data/subscription-enrollment"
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
import { Metadata } from "next"
import { notFound, redirect } from "next/navigation"

export const metadata: Metadata = {
  title: "Checkout",
}

export default async function Checkout({
  params,
  searchParams,
}: {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ step?: string }>
}) {
  const [{ countryCode }, { step }, cart] = await Promise.all([params, searchParams, retrieveCart()])

  if (!cart) {
    return notFound()
  }

  const [customer, providers] = await Promise.all([
    retrieveCustomer(),
    listCartPaymentMethods(cart.region_id ?? ""),
  ])
  const paymentMethods = providers?.filter(({ id }) => id in paymentInfoMap) ?? []
  const collection = cart.payment_collection
  const sessions = collection?.payment_sessions?.filter(
    (session) => paymentMethods.some(({ id }) => id === session.provider_id),
  )
  if (step === "review" && collection?.payment_sessions?.length && !sessions?.length) {
    redirect(`/${countryCode}/checkout?step=payment`)
  }
  const checkoutCart = collection
    ? { ...cart, payment_collection: { ...collection, payment_sessions: sessions } }
    : cart
  const shippingOptions = (await listCartShippingMethods(cart.id)) ?? []
  const pendingReferralCode = await getPendingReferralCode(cart)

  // A subscription cart is checked out on its own, by a signed in customer,
  // under the offer it was bought with. Anything else gets a clear stop here
  // rather than a failure at the final step.
  let subscriptionNotice: string | null = null
  let subscriptionOffer = null

  if (isSubscriptionCart(cart)) {
    const issue = validateSubscriptionCart(cart)

    if (!isSubscriptionEnrollmentEnabled(cart.shipping_address?.country_code || countryCode)) {
      subscriptionNotice = "New subscriptions are not available right now. Remove the subscription from your cart to continue."
    } else if (issue) {
      subscriptionNotice = describeCartIssue(issue)
    } else if (customer) {
      const item = getSubscriptionItems(cart.items)[0]
      const offer = item?.product_id && item.variant_id
        ? await getSubscriptionOffer(item.product_id, item.variant_id, true) : null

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
      {subscriptionNotice ? (
        <SubscriptionBlocked message={subscriptionNotice} />
      ) : needsSignIn ? (
        <SubscriptionGate />
      ) : (
        <PaymentWrapper cart={checkoutCart}>
          <CheckoutForm
            cart={checkoutCart}
            customer={customer}
            paymentMethods={paymentMethods}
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
