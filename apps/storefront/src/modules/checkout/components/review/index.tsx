"use client"

import { Heading, Text, clx } from "@modules/common/components/ui"

import PaymentButton from "../payment-button"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useSearchParams } from "next/navigation"
import { HttpTypes } from "@medusajs/types"
import { policyPaths, returnsPolicy } from "@lib/policies"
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
    <div className="bg-ui-bg-base">
      <div className="flex flex-row items-center justify-between mb-6">
        <Heading
          level="h2"
          className={clx(
            "flex flex-row text-3xl-regular gap-x-2 items-baseline",
            {
              "opacity-50 pointer-events-none select-none": !isOpen,
            }
          )}
        >
          Review
        </Heading>
      </div>
      {isOpen && previousStepsCompleted && (
        <>
          <div className="flex items-start gap-x-1 w-full mb-6">
            <div className="w-full">
              <Text className="txt-medium-plus text-ui-fg-base mb-1">
                By clicking the Place Order button, you confirm that you have
                read, understand and accept our{" "}
                <LocalizedClientLink
                  href={policyPaths.terms}
                  className="underline"
                >
                  Terms
                </LocalizedClientLink>{" "}
                and{" "}
                <LocalizedClientLink
                  href={policyPaths.returns}
                  className="underline"
                >
                  {returnsPolicy.name}
                </LocalizedClientLink>
                , and acknowledge our{" "}
                <LocalizedClientLink
                  href={policyPaths.privacy}
                  className="underline"
                >
                  Privacy
                </LocalizedClientLink>{" "}
                policy.
              </Text>
              <Text className="txt-medium text-ui-fg-subtle mb-6">
                {returnsPolicy.openedNotReturnable}
              </Text>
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
    </div>
  )
}

export default Review
