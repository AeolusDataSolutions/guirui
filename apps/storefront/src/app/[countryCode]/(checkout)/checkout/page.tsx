import { paymentInfoMap } from "@lib/constants"
import { listCartPaymentMethods } from "@lib/data/payment"
import { retrieveCart } from "@lib/data/cart"
import { getPendingReferralCode } from "@lib/data/referral"
import { listCartShippingMethods } from "@lib/data/fulfillment"
import { retrieveCustomer } from "@lib/data/customer"
import {
  getRenewalShippingQuote,
  getSubscriptionOffer,
} from "@lib/data/subscriptions"
import { isSubscriptionEnrollmentEnabled } from "@lib/data/subscription-enrollment"
import { isSubscriptionEmailSignInEnabled } from "@lib/data/subscription-sign-in-flag"
import {
  describeCartIssue,
  getSubscriptionItems,
  isSubscriptionCart,
  planSubscriptionSplit,
  resolveSubscriptionLine,
  validateSubscriptionCart,
} from "@lib/util/subscriptions"
import {
  needsSubscriptionCartTransfer,
  subscriptionCheckoutGate,
} from "@lib/util/subscription-sign-in"
import CheckoutTracker from "@modules/checkout/components/checkout-tracker"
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
  const subscriptionCart = isSubscriptionCart(cart)
  const emailSignInEnabled = isSubscriptionEmailSignInEnabled()
  // Medusa's Store API includes customer.id in its default cart fields.
  const cartWithCustomer: typeof cart & { customer?: { id: string } | null } = cart
  const needsCartTransfer = needsSubscriptionCartTransfer(
    subscriptionCart,
    cart.customer_id ?? cartWithCustomer.customer?.id,
    customer?.id
  )

  // A subscription cart is checked out under the offer it was bought with.
  // Guests check out directly (the subscription binds to the customer record
  // for the checkout email); only a signed-in identity mismatch gets the
  // transfer prompt. Anything else gets a clear stop here rather than a
  // failure at the final step.
  let subscriptionNotice: string | null = null
  let subscriptionOffer = null
  let renewalShippingQuote = null

  if (subscriptionCart) {
    const issue = validateSubscriptionCart(cart)
    // Mixed/multiple-subscription carts separate at the address step
    // (setAddresses splits them), so they must reach the address form
    // instead of the blocked notice. Offer/quote fetch is skipped here;
    // it runs on the split carts after submit.
    const needsSplit = planSubscriptionSplit(cart.items).needsSplit

    if (!isSubscriptionEnrollmentEnabled(cart.shipping_address?.country_code || countryCode)) {
      subscriptionNotice = "New subscriptions are not available right now. Remove the subscription from your cart to continue."
    } else if (needsSplit) {
      if (step !== "address") {
        redirect(`/${countryCode}/checkout?step=address`)
      }
    } else if (issue) {
      subscriptionNotice = describeCartIssue(issue)
    } else if (!needsCartTransfer) {
      const item = getSubscriptionItems(cart.items)[0]
      const offer = item?.product_id && item.variant_id
        ? await getSubscriptionOffer(item.product_id, item.variant_id, true, cart.region_id ?? undefined) : null

      if (resolveSubscriptionLine(cart, offer)) {
        subscriptionOffer = offer
        if (offer?.renewal_shipping_required && cart.shipping_address?.country_code) {
          renewalShippingQuote = await getRenewalShippingQuote(cart.id)
        }
      } else {
        subscriptionNotice =
          "This subscription is not available right now. Remove it from your cart or try again later."
      }
    }
  }

  const checkoutDestination = `/${countryCode}/checkout${
    step ? `?step=${encodeURIComponent(step)}` : ""
  }`

  return (
    <div className="grid grid-cols-1 small:grid-cols-[minmax(0,1fr)_380px] large:grid-cols-[minmax(0,1fr)_416px] content-container gap-12 small:gap-x-12 large:gap-x-20 py-16 small:py-24">
      <CheckoutTracker
        currencyCode={cart.currency_code ?? "usd"}
        itemCount={cart.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0}
        hasSubscription={subscriptionCart}
      />
      <h1 className="sr-only">Checkout</h1>
      {subscriptionNotice ? (
        <SubscriptionBlocked message={subscriptionNotice} />
      ) : subscriptionCheckoutGate({
          isSubscriptionCart: subscriptionCart,
          needsCartTransfer,
          hasSubscriptionNotice: !!subscriptionNotice,
        }) === "transfer" ? (
        <SubscriptionGate
          enabled={emailSignInEnabled}
          countryCode={countryCode}
          destination={checkoutDestination}
          defaultEmail={customer?.email ?? cart.email ?? undefined}
          cartTransferPending={needsCartTransfer}
        />
      ) : (
        <CheckoutForm
          cart={checkoutCart}
          customer={customer}
          paymentMethods={paymentMethods}
          subscriptionOffer={subscriptionOffer}
          renewalShippingQuote={renewalShippingQuote}
        />
      )}
      <CheckoutSummary
        cart={cart}
        pendingReferralCode={pendingReferralCode}
        shippingOptions={shippingOptions}
      />
    </div>
  )
}
