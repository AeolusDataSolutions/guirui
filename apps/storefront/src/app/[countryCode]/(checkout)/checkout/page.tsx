import { paymentInfoMap } from "@lib/constants"
import { checkoutStepRedirect } from "@lib/util/checkout-step-redirect"
import { listCartPaymentMethods } from "@lib/data/payment"
import { alignCartToCountry, retrieveCart } from "@lib/data/cart"
import { getPendingReferralCode } from "@lib/data/referral"
import { listCartShippingMethods } from "@lib/data/fulfillment"
import { retrieveCustomer } from "@lib/data/customer"
import {
  getCartSubscriptionOffers,
  getRenewalShippingQuote,
  syncSubscriptionPricing,
} from "@lib/data/subscriptions"
import { isSubscriptionEnrollmentEnabled } from "@lib/data/subscription-enrollment"
import { isSubscriptionEmailSignInEnabled } from "@lib/data/subscription-sign-in-flag"
import {
  describeCartIssue,
  isMixedSubscriptionCheckoutEnabled,
  isSubscriptionCart,
  planSubscriptionSplit,
  resolveSubscriptionLines,
  validateSubscriptionCart,
} from "@lib/util/subscriptions"
import {
  needsSubscriptionCartTransfer,
  subscriptionCheckoutGate,
} from "@lib/util/subscription-sign-in"
import CurrencySwitchNotice from "@modules/common/components/currency-switch-notice"
import CheckoutTracker from "@modules/checkout/components/checkout-tracker"
import SubscriptionBlocked from "@modules/checkout/components/subscription-blocked"
import SubscriptionGate from "@modules/checkout/components/subscription-gate"
import CheckoutForm from "@modules/checkout/templates/checkout-form"
import CheckoutSummary from "@modules/checkout/templates/checkout-summary"
import type { SubscriptionOffer } from "@lib/util/subscription-types"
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
  searchParams: Promise<{ step?: string; switched?: string }>
}) {
  const [{ countryCode }, { step, switched }, fetchedCart] = await Promise.all([params, searchParams, retrieveCart()])

  if (!fetchedCart) {
    return notFound()
  }

  // Checkout prices in the currency of the page's country, as the cart pages do.
  const { cart: initialCart, switchedFrom } = await alignCartToCountry(fetchedCart, countryCode)
  const stepRedirect = checkoutStepRedirect({
    countryCode,
    step,
    switchedFrom,
    hasShippingAddress: !!initialCart.shipping_address?.address_1,
  })
  if (stepRedirect) {
    redirect(stepRedirect)
  }
  let cart = initialCart
  // Price the subscription lines before the payment step renders: the Stripe
  // Elements amount must match the cart total the payment session uses.
  if (isMixedSubscriptionCheckoutEnabled() && isSubscriptionCart(cart)) {
    const synced = await syncSubscriptionPricing(cart.id, { revalidate: false })
    if (synced.ok) {
      cart = (await retrieveCart(cart.id, undefined, { fresh: true })) ?? cart
    }
    if (!cart) {
      return notFound()
    }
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
  let subscriptionOffers: SubscriptionOffer[] = []
  let renewalShippingQuote = null

  if (subscriptionCart) {
    const issue = validateSubscriptionCart(cart)
    // The split remains the default. With the single-checkout flag on the
    // cart stays whole and every subscription line is validated here.
    const needsSplit =
      planSubscriptionSplit(cart.items).needsSplit &&
      !isMixedSubscriptionCheckoutEnabled()

    if (!isSubscriptionEnrollmentEnabled(cart.shipping_address?.country_code || countryCode)) {
      subscriptionNotice = "New subscriptions are not available right now. Remove the subscription from your cart to continue."
    } else if (needsSplit) {
      if (step !== "address") {
        redirect(`/${countryCode}/checkout?step=address`)
      }
    } else if (issue) {
      subscriptionNotice = describeCartIssue(issue)
    } else if (!needsCartTransfer) {
      const offers = await getCartSubscriptionOffers(cart)

      if (resolveSubscriptionLines(cart, offers)) {
        subscriptionOffers = offers
        if (
          offers.some((offer) => offer.renewal_shipping_required) &&
          cart.shipping_address?.country_code
        ) {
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
    <>
    <CurrencySwitchNotice fromCurrency={switchedFrom ?? switched ?? null} toCurrency={cart.currency_code} />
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
          subscriptionOffers={subscriptionOffers}
          renewalShippingQuote={renewalShippingQuote}
        />
      )}
      <CheckoutSummary
        cart={cart}
        pendingReferralCode={pendingReferralCode}
        shippingOptions={shippingOptions}
      />
    </div>
    </>
  )
}
