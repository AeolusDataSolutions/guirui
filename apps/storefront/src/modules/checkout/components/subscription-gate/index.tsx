"use client"

import LoginTemplate from "@modules/account/templates/login-template"
import { Heading, Text } from "@modules/common/components/ui"

/**
 * Shown in place of the checkout form when a subscription cart has no signed
 * in customer. A subscription belongs to a customer, so renewals can be
 * charged and managed from their account. Signing in or creating an account
 * revalidates the page, which then renders the checkout for the same cart.
 */
export default function SubscriptionGate() {
  return (
    <div
      className="flex flex-col gap-y-4 bg-ui-bg-base"
      data-testid="subscription-gate"
    >
      <Heading level="h2" className="text-3xl-regular">
        Sign in to subscribe
      </Heading>
      <Text className="txt-medium text-ui-fg-subtle">
        A subscription is tied to your account, so you can skip, pause or cancel
        deliveries and choose the card it renews with. Sign in or create an
        account to continue with the same cart.
      </Text>
      <LoginTemplate />
    </div>
  )
}
