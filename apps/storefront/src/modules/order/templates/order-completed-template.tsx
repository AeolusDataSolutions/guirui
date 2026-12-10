import { cookies as nextCookies } from "next/headers"

import CartTotals from "@modules/common/components/cart-totals"
import Help from "@modules/order/components/help"
import Items from "@modules/order/components/items"
import OnboardingCta from "@modules/order/components/onboarding-cta"
import OrderConfirmationHeader from "@modules/order/components/order-confirmation-header"
import PendingCheckoutNotice from "@modules/order/components/pending-checkout-notice"
import ShippingDetails from "@modules/order/components/shipping-details"
import PaymentDetails from "@modules/order/components/payment-details"
import NextSteps from "@modules/order/components/next-steps"
import FlightCredit from "@modules/order/components/flight-credit"
import SubscriptionConfirmation from "@modules/order/components/subscription-confirmation"
import AccountPrompt from "@modules/order/components/account-prompt"
import FulfillmentTracking, {
  type TrackingFulfillment,
} from "@modules/order/components/fulfillment-tracking"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { returnsPolicy } from "@lib/policies"
import { getLivePendingCarts } from "@lib/data/pending-carts"
import { isSubscriptionEmailSignInEnabled } from "@lib/data/subscription-sign-in-flag"
import { buildRegisterPrefillFromOrder } from "@lib/util/register-prefill"
import { getSubscriptionItems } from "@lib/util/subscriptions"
import { HttpTypes } from "@medusajs/types"

type OrderCompletedTemplateProps = {
  order: HttpTypes.StoreOrder
  /** True when no customer session is signed in. */
  guest: boolean
  /** Tracking and the Flight code from the post-purchase endpoint. */
  flightCreditCode: string | null
  fulfillments: TrackingFulfillment[] | null
  /** Subscription id from the redirect after subscribing, if any. */
  subscriptionId?: string | null
}

export default async function OrderCompletedTemplate({
  order,
  guest,
  flightCreditCode,
  fulfillments,
  subscriptionId = null,
}: OrderCompletedTemplateProps) {
  const cookies = await nextCookies()

  const isOnboarding = cookies.get("_medusa_onboarding")?.value === "true"
  const accountPrefill = guest ? buildRegisterPrefillFromOrder(order) : null
  const emailSignInEnabled = isSubscriptionEmailSignInEnabled()
  const hasSubscriptionItem = getSubscriptionItems(order.items).length > 0
  // A guest subscription buyer verifies the order email in the subscription
  // block; the generic account prompt would only repeat that ask.
  const showAccountPrompt = !(guest && hasSubscriptionItem && emailSignInEnabled)
  // A split checkout queues the remaining carts behind this order. Only
  // carts that still exist, are open and hold items count; the cookie is
  // never rewritten here (read-only render).
  const pendingCarts = await getLivePendingCarts()

  return (
    <div className="bg-paper py-16 small:py-24 min-h-[calc(100vh-120px)]">
      <div className="content-container flex flex-col justify-center items-center gap-y-8 max-w-4xl h-full w-full">
        {isOnboarding && <OnboardingCta orderId={order.id} />}
        <div
          className="flex w-full flex-col gap-10 small:gap-12"
          data-testid="order-complete-container"
        >
          <OrderConfirmationHeader order={order} />
          <PendingCheckoutNotice count={pendingCarts.length} />
          <SubscriptionConfirmation
            order={order}
            subscriptionId={subscriptionId}
            guest={guest}
            emailSignInEnabled={emailSignInEnabled}
          />
          <div className="flex flex-col gap-4" data-testid="order-summary">
            <h2 className="editorial-heading text-storefront-mobile-heading small:text-storefront-section">
              Order summary
            </h2>
            <Items order={order} />
            <CartTotals totals={order} />
          </div>
          <div
            className="grid grid-cols-1 gap-10 border-t border-mist pt-8 small:grid-cols-2 small:gap-12"
            data-testid="delivery-payment"
          >
            <ShippingDetails order={order} layout="stacked" />
            <PaymentDetails order={order} />
          </div>
          <NextSteps />
          <FulfillmentTracking fulfillments={fulfillments} />
          <div className="flex flex-col gap-8 border-t border-mist pt-8">
            <FlightCredit items={order.items} code={flightCreditCode} />
            {showAccountPrompt && (
              <AccountPrompt guest={guest} prefill={accountPrefill} />
            )}
            <section
              className="flex flex-col gap-y-2 text-sm text-ink-soft"
              data-testid="returns-summary"
            >
              <h2 className="editorial-heading text-storefront-mobile-heading">Returns</h2>
              <p className="leading-relaxed">{returnsPolicy.summary}</p>
              <LocalizedClientLink
                href={returnsPolicy.path}
                className="underline underline-offset-4 text-ink hover:text-matcha w-fit transition-colors"
              >
                Read our returns policy
              </LocalizedClientLink>
            </section>
            <Help />
          </div>
        </div>
      </div>
    </div>
  )
}
