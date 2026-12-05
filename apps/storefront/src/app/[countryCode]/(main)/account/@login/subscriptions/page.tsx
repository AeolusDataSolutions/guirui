import { isSubscriptionEmailSignInEnabled } from "@lib/data/subscription-sign-in-flag"
import { subscriptionAccountPath } from "@lib/util/subscription-sign-in"
import { isSubscriptionsEnabled } from "@lib/util/subscriptions"
import SubscriptionSignIn from "@modules/account/components/subscription-sign-in"
import LoginTemplate from "@modules/account/templates/login-template"
import { notFound } from "next/navigation"

/**
 * Signed-out deep link to subscription management. The customer verifies a
 * six-digit code and comes back to this exact localized page; no password or
 * registration is required and no cart is transferred on the management path.
 */
export default async function LoginSubscriptionsPage({
  params,
}: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await params

  if (!isSubscriptionsEnabled()) {
    notFound()
  }

  if (!isSubscriptionEmailSignInEnabled()) {
    return <LoginTemplate />
  }

  return (
    <div
      className="max-w-md w-full flex flex-col"
      data-testid="subscription-login-page"
    >
      <h1 className="display mt-2 mb-2 text-storefront-section small:text-storefront-display">
        Sign in to manage your subscriptions
      </h1>
      <p className="font-sans text-sm leading-relaxed text-ink-soft mb-7">
        Use the email on your subscription. We&apos;ll send a six-digit code so
        you can manage deliveries without a password.
      </p>
      <SubscriptionSignIn
        mode="account"
        countryCode={countryCode}
        destination={subscriptionAccountPath(countryCode)}
      />
    </div>
  )
}
