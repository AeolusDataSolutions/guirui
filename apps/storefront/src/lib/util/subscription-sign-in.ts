/**
 * Client-safe types, copy and path helpers for signing in to subscriptions
 * with a six-digit email code. The runtime flag lives on the server in
 * `lib/data/subscription-sign-in-flag` so it is never bundled for the client.
 */

export const CODE_SENT_MESSAGE =
  "If that email can receive codes, we sent one."

export const REQUEST_ERROR_MESSAGE =
  "We couldn't send a code right now. Please try again."

export const EMAIL_REQUIRED_MESSAGE = "Enter a valid email address."

export const CODE_REQUIRED_MESSAGE =
  "Enter the six-digit code from your email."

export const VERIFY_ERROR_MESSAGE =
  "That code is invalid or has expired. Request a new code."

export const SIGN_IN_DISABLED_MESSAGE =
  "Email sign-in is temporarily unavailable. Please try again later."

export const TRANSFER_FAILED_MESSAGE =
  "You're signed in, but we couldn't attach your cart to your account. Your cart is still saved, so you can try again."

export type SubscriptionSignInAccountState =
  | { state: "error"; error: string; email?: string }
  | { state: "code_sent"; email: string }
  | {
      state: "transfer_failed"
      error: string
      email: string
      destination: string
    }

export type SubscriptionSignInState = SubscriptionSignInAccountState | null

/** Six digits, with any spaces from a paste or autofill removed. */
export function normalizeSubscriptionSignInCode(
  value: unknown
): string | null {
  if (typeof value !== "string") {
    return null
  }

  const code = value.replace(/\s/g, "")
  return /^\d{6}$/.test(code) ? code : null
}

/**
 * Whether a signed-in customer still has an unattached subscription cart at
 * checkout. The transfer can have failed after the auth cookie was installed,
 * so the checkout page offers the transfer retry instead of the guest gate.
 */
export function needsSubscriptionCartTransfer(
  isSubscriptionCart: boolean,
  cartCustomerId: string | null | undefined,
  customerId: string | null | undefined
): boolean {
  return isSubscriptionCart && !!customerId && cartCustomerId !== customerId
}

/**
 * Which gate, if any, stands between the shopper and the checkout form.
 * Guests are no longer gated: identity is established by the checkout email
 * (the subscription binds to the customer record for that email at the
 * address step), and email verification happens after purchase. Only the
 * signed-in identity-mismatch transfer still needs the gate, and a
 * subscription notice always takes precedence over it.
 */
export function subscriptionCheckoutGate(input: {
  isSubscriptionCart: boolean
  needsCartTransfer: boolean
  hasSubscriptionNotice: boolean
}): "transfer" | null {
  return input.isSubscriptionCart &&
    input.needsCartTransfer &&
    !input.hasSubscriptionNotice
    ? "transfer"
    : null
}

/**
 * The localized subscriptions destination. The country is kept to two
 * letters so a malformed route segment can never build an off-site path, and
 * the subscription id is encoded before it becomes a path segment.
 */
export function subscriptionAccountPath(
  countryCode: string,
  id?: string
): string {
  const country = /^[a-z]{2}$/i.test(countryCode.trim())
    ? countryCode.trim().toLowerCase()
    : "us"
  const base = `/${country}/account/subscriptions`

  return id ? `${base}/${encodeURIComponent(id)}` : base
}
