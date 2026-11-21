import { Heading } from "@modules/common/components/ui"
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

  return (
    <div className="py-6 min-h-[calc(100vh-64px)]">
      <div className="content-container flex flex-col justify-center items-center gap-y-10 max-w-4xl h-full w-full">
        {isOnboarding && <OnboardingCta orderId={order.id} />}
        <div
          className="flex flex-col gap-4 max-w-4xl h-full bg-ui-bg-base w-full py-10"
          data-testid="order-complete-container"
        >
          <Heading
            level="h1"
            className="flex flex-col gap-y-3 text-ui-fg-base text-3xl mb-4"
          >
            <span>Thank you!</span>
            <span>Your order was placed successfully.</span>
          </Heading>
          <SubscriptionConfirmation
            order={order}
            subscriptionId={subscriptionId}
          />
          <AccountPrompt guest={guest} />
          <NextSteps />
          <FlightCredit items={order.items} code={flightCreditCode} />
          <FulfillmentTracking fulfillments={fulfillments} />
          <OrderDetails order={order} />
          <Heading level="h2" className="flex flex-row text-3xl-regular">
            Summary
          </Heading>
          <Items order={order} />
          <CartTotals totals={order} />
          <ShippingDetails order={order} />
          <PaymentDetails order={order} />
          <section
            className="flex flex-col gap-y-2 text-base-regular"
            data-testid="returns-summary"
          >
            <Heading level="h2" className="text-base-semi">
              Returns
            </Heading>
            <p>{returnsPolicy.summary}</p>
            <LocalizedClientLink
              href={returnsPolicy.path}
              className="underline w-fit"
            >
              Read the Guirui Promise
            </LocalizedClientLink>
          </section>
          <Help />
        </div>
      </div>
    </div>
  )
}
