"use client"

import LoginTemplate from "@modules/account/templates/login-template"

/**
 * Shown in place of the checkout form when a subscription cart has no signed
 * in customer. A subscription belongs to a customer, so renewals can be
 * charged and managed from their account. Signing in or creating an account
 * revalidates the page, which then renders the checkout for the same cart.
 */
export default function SubscriptionGate() {
  return (
    <div
      className="flex flex-col gap-y-4 bg-paper-deep p-6 h-fit"
      data-testid="subscription-gate"
    >
      <h2 className="editorial-heading text-ink text-storefront-mobile-heading small:text-storefront-section">
        Sign in to subscribe
      </h2>
      <p className="font-sans text-sm leading-relaxed text-ink-soft">
        A subscription is tied to your account, so you can skip, pause or cancel
        deliveries and choose the card it renews with. Sign in or create an
        account to continue with the same cart.
      </p>
      <LoginTemplate />
    </div>
  )
}
