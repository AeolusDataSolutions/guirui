/**
 * Redirect targets for server actions must stay inside the storefront. Only a
 * local path is accepted: one leading slash, no protocol-relative form, no
 * backslashes (which some clients normalise to a slash) and no control
 * characters. Search strings and hashes are kept, so a direct link to a
 * localized account page survives sign-in unchanged.
 */
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/

export function isSafeLocalRedirectPath(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0) {
    return false
  }

  if (!value.startsWith("/") || value.startsWith("//")) {
    return false
  }

  if (value.includes("\\") || CONTROL_CHARACTERS.test(value)) {
    return false
  }

  return true
}

/**
 * The requested local path, or the fallback when the request is missing or
 * unsafe. The fallback is validated too so a bad caller can never turn a
 * rejected external URL into a redirect off the storefront.
 */
export function safeLocalRedirectPath(value: unknown, fallback = "/"): string {
  if (isSafeLocalRedirectPath(value)) {
    return value
  }

  return isSafeLocalRedirectPath(fallback) ? fallback : "/"
}
