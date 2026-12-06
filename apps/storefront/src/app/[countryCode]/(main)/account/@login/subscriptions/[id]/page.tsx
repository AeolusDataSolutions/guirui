import { isSubscriptionEmailSignInEnabled } from "@lib/data/subscription-sign-in-flag"
import { subscriptionAccountPath } from "@lib/util/subscription-sign-in"
import { isSubscriptionsEnabled } from "@lib/util/subscriptions"
import SubscriptionSignIn from "@modules/account/components/subscription-sign-in"
import LoginTemplate from "@modules/account/templates/login-template"
import { notFound } from "next/navigation"

/**
 * Signed-out deep link to a single subscription. The encoded id is kept so
 * verification redirects to exactly the localized page the email link opened.
 */
export default async function LoginSubscriptionDetailPage({
  params,
}: {
  params: Promise<{ countryCode: string; id: string }>
}) {
  const { countryCode, id } = await params

  if (!isSubscriptionsEnabled()) {
    notFound()
  }

  if (!isSubscriptionEmailSignInEnabled()) {
    return <LoginTemplate />
  }

  return (
    <div
      className="max-w-md w-full flex flex-col"
      data-testid="subscription-detail-login-page"
    >
      <h1 className="display mt-2 mb-2 text-storefront-section small:text-storefront-display">
        Sign in to manage your subscription
      </h1>
      <p className="font-sans text-sm leading-relaxed text-ink-soft mb-7">
        Use the email on your subscription. We&apos;ll send a six-digit code so
        you can skip, pause or cancel without a password.
      </p>
      <SubscriptionSignIn
        mode="account"
        countryCode={countryCode}
        destination={subscriptionAccountPath(countryCode, id)}
      />
    </div>
  )
}
