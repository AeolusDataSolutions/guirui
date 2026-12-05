import "server-only"

/** Runtime switch for email-code sign-in, read on the server only. */
export function isSubscriptionEmailSignInEnabled(): boolean {
  return process.env.SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED === "true"
}
