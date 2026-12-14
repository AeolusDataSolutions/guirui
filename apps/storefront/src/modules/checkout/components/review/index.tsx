"use client"

import { EditorialStepHeader } from "@modules/checkout/components/editorial-controls"
import PaymentButton from "../payment-button"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useSearchParams } from "next/navigation"
import { HttpTypes } from "@medusajs/types"
import { policyPaths } from "@lib/policies"
import type {
  SubscriptionOffer,
  SubscriptionRenewalShippingQuote,
} from "@lib/util/subscription-types"
import { isPaymentStepReady } from "@lib/util/payment-ready"
import { isSubscriptionCart } from "@lib/util/subscriptions"
import { useState } from "react"
import { useCheckoutPayment } from "../payment-wrapper/checkout-payment-context"
import SubscriptionDisclosure from "../subscription-disclosure"

const Review = ({
  cart,
  subscriptionOffers = [],
  subscriptionOffer = null,
  renewalShippingQuote = null,
}: {
  cart: HttpTypes.StoreCart
  /** Offers behind the subscription lines; the disclosure is built from them. */
  subscriptionOffers?: SubscriptionOffer[]
  /** Single-offer callers can keep passing one. */
  subscriptionOffer?: SubscriptionOffer | null
  renewalShippingQuote?: SubscriptionRenewalShippingQuote | null
}) => {
  const searchParams = useSearchParams()
  const [acknowledged, setAcknowledged] = useState(false)
  const subscribing = isSubscriptionCart(cart)
  const offers =
    subscriptionOffers.length > 0
      ? subscriptionOffers
      : subscriptionOffer
        ? [subscriptionOffer]
        : []

  const isOpen = searchParams.get("step") === "review"

  // Stripe-like methods are ready once the shopper confirmed their details
  // (kept in memory); cart changes that drop the payment session do not
  // matter, as the PaymentIntent is only created at Place Order.
  const { selectedProviderId, detailsConfirmed } = useCheckoutPayment()

  const previousStepsCompleted =
    cart.shipping_address &&
    (cart.shipping_methods?.length ?? 0) > 0 &&
    isPaymentStepReady({ cart, selectedProviderId, detailsConfirmed })

  return (
    <section className="bg-paper">
      <EditorialStepHeader title="Review" isInactive={!isOpen} />
      {isOpen && previousStepsCompleted && (
        <>
          <div className="flex items-start gap-x-1 w-full mb-6">
            <div className="w-full space-y-2 font-sans text-sm leading-relaxed">
              <p className="text-ink">
                By clicking the Place Order button, you confirm that you have
                read, understand and accept our{" "}
                <LocalizedClientLink
                  href={policyPaths.terms}
                  className="underline underline-offset-4 hover:text-matcha transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  Terms
                </LocalizedClientLink>{" "}
                and{" "}
                <LocalizedClientLink
                  href={policyPaths.returns}
                  className="underline underline-offset-4 hover:text-matcha transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  returns policy
                </LocalizedClientLink>
                , and acknowledge our{" "}
                <LocalizedClientLink
                  href={policyPaths.privacy}
                  className="underline underline-offset-4 hover:text-matcha transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  Privacy
                </LocalizedClientLink>{" "}
                policy.
              </p>
            </div>
          </div>
          {subscribing && offers.length > 0 && (
            <SubscriptionDisclosure
              cart={cart}
              offers={offers}
              renewalShippingQuote={renewalShippingQuote}
              acknowledged={acknowledged}
              onAcknowledge={setAcknowledged}
            />
          )}
          <PaymentButton
            cart={cart}
            subscriptionAcknowledged={acknowledged}
            data-testid="submit-order-button"
          />
        </>
      )}
    </section>
  )
}

export default Review
