"use client"

import { EditorialStepHeader } from "@modules/checkout/components/editorial-controls"
import PaymentButton from "../payment-button"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useSearchParams } from "next/navigation"
import { HttpTypes } from "@medusajs/types"
import { policyPaths, returnsPolicy, sellerLine, supportEmail } from "@lib/policies"
import type { SubscriptionOffer } from "@lib/util/subscription-types"
import { isSubscriptionCart } from "@lib/util/subscriptions"
import { useState } from "react"
import SubscriptionDisclosure from "../subscription-disclosure"

const Review = ({
  cart,
  subscriptionOffer = null,
}: {
  cart: HttpTypes.StoreCart
  /** Offer behind a subscription cart; the disclosure is built from it. */
  subscriptionOffer?: SubscriptionOffer | null
}) => {
  const searchParams = useSearchParams()
  const [acknowledged, setAcknowledged] = useState(false)
  const subscribing = isSubscriptionCart(cart)

  const isOpen = searchParams.get("step") === "review"

  const paidByGiftcard = !!(
    (cart as unknown as Record<string, unknown>)?.gift_cards && ((cart as unknown as Record<string, unknown>)?.gift_cards as unknown[])?.length > 0 && cart?.total === 0
  )

  const previousStepsCompleted =
    cart.shipping_address &&
    (cart.shipping_methods?.length ?? 0) > 0 &&
    (cart.payment_collection || paidByGiftcard)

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
              <p className="text-ink-soft">
                {returnsPolicy.openedNotReturnable}
              </p>
              <p className="text-ink-soft mb-4" data-testid="checkout-seller">
                Sold by {sellerLine}. Email {supportEmail} and we&apos;ll send you
                our legal name, address and returns policy.
              </p>
            </div>
          </div>
          {subscribing && subscriptionOffer && (
            <SubscriptionDisclosure
              cart={cart}
              offer={subscriptionOffer}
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
