// Ambassador referral links: `?ref=CODE` on any page. Pure and Edge-safe, so
// the middleware can import it.

export const REF_PARAM = "ref"
export const REF_COOKIE = "_guirui_ref"
export const REF_MAX_AGE_SECONDS = 60 * 60 * 24 * 30

const REF_CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{2,31}$/

/** Returns the upper-cased promotion code, or null when it isn't a plausible one. */
export function normalizeRefCode(raw: string | null | undefined): string | null {
  const code = raw?.trim().toUpperCase()
  return code && REF_CODE_PATTERN.test(code) ? code : null
}

export type ReferralSplit = {
  /** The address carried a `ref` parameter, valid or not. */
  present: boolean
  /** The normalized code from the last `ref` parameter, if valid. */
  code: string | null
  /** The query string without `ref`, including the leading "?", or "". */
  search: string
}

/** Splits `ref` out of the query so the middleware can redirect to a clean address. */
export function splitReferral(params: URLSearchParams): ReferralSplit {
  const refs = params.getAll(REF_PARAM)
  const rest = new URLSearchParams(params)
  rest.delete(REF_PARAM)
  const query = rest.toString()

  return {
    present: refs.length > 0,
    code: normalizeRefCode(refs[refs.length - 1]),
    search: query ? `?${query}` : "",
  }
}

/**
 * Medusa rejects a code whose campaign budget is per customer email (the
 * ambassador pilot) while the cart has no email yet. This is the exact
 * wording as of 2.23, proven in the backend integration test
 * ambassador-promotion-budget.spec.ts.
 */
const MISSING_EMAIL_PATTERN = /attribute value for .* is required by promotion/i

/** True when Medusa refused a code only because the cart has no email yet. */
export function isMissingEmailError(message: string | null | undefined): boolean {
  return !!message && MISSING_EMAIL_PATTERN.test(message)
}

/**
 * For an email that already used an ambassador code Medusa answers 200 and
 * simply leaves the code off the cart, so this text is shown when a typed
 * code did not land.
 */
export const CODE_NOT_APPLIED_MESSAGE =
  "This code couldn't be applied to this order. Ambassador codes work once per email address, so it may already have been used."

/**
 * An automatic promotion (the TRIO bundle discount) does not combine with an
 * ambassador code, so applying the code takes it off the cart.
 */
export const AUTOMATIC_DISCOUNT_REPLACED_MESSAGE =
  "Your code replaces the bundle discount, since the two can't be combined. Remove the code to get the bundle discount back."

export function pendingCodeMessage(code: string): string {
  return `${code} will be applied at checkout, once we have your email.`
}
