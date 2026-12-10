import { cookies as nextCookies } from "next/headers"

import CartTotals from "@modules/common/components/cart-totals"
import Help from "@modules/order/components/help"
import Items from "@modules/order/components/items"
import OnboardingCta from "@modules/order/components/onboarding-cta"
import OrderDetails from "@modules/order/components/order-details"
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
import { getPendingCartIds } from "@lib/data/cookies"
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
  // A split checkout queues the remaining carts behind this order; while
  // any remain, the confirmation page points back to checkout for them.
  const pendingCartIds = await getPendingCartIds()

  return (
    <div className="bg-paper py-16 small:py-24 min-h-[calc(100vh-120px)]">
      <div className="content-container flex flex-col justify-center items-center gap-y-8 max-w-4xl h-full w-full">
        {isOnboarding && <OnboardingCta orderId={order.id} />}
        <div
          className="flex w-full flex-col gap-10 small:gap-12"
          data-testid="order-complete-container"
        >
          <div className="pb-6 border-b border-mist">
            <h1 className="display mt-2 flex flex-col gap-y-1 text-storefront-section small:text-storefront-display">
              <span>Thank you!</span>
              <span>Your order was placed successfully.</span>
            </h1>
          </div>
          {pendingCartIds.length > 0 && (
            <section
              className="flex w-full flex-col gap-2 border-t border-mist pt-4"
              data-testid="split-carts-notice"
            >
              <p className="font-serif text-lg">More items to check out</p>
              <p className="font-sans text-sm text-ink-soft leading-relaxed">
                Some items were split into a separate cart so they can check
                out separately. Continue checkout to finish them.
              </p>
              <LocalizedClientLink
                href="/checkout"
                className="btn-ink w-fit"
                data-testid="split-carts-checkout-link"
              >
                Continue checkout
              </LocalizedClientLink>
            </section>
          )}
          {showAccountPrompt && (
            <AccountPrompt guest={guest} prefill={accountPrefill} />
          )}
          <NextSteps />
          <FlightCredit items={order.items} code={flightCreditCode} />
          <FulfillmentTracking fulfillments={fulfillments} />
          <OrderDetails order={order} />
          <div className="flex flex-col gap-4">
            <h2 className="editorial-heading text-storefront-mobile-heading small:text-storefront-section">
              Summary
            </h2>
            <Items order={order} />
            <CartTotals totals={order} />
            <SubscriptionConfirmation
              order={order}
              subscriptionId={subscriptionId}
              guest={guest}
              emailSignInEnabled={emailSignInEnabled}
            />
          </div>
          <ShippingDetails order={order} />
          <PaymentDetails order={order} />
          <section
            className="flex flex-col gap-y-2 text-sm text-ink-soft pt-2"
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
  )
}
