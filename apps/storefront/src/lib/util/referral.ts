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
