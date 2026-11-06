/**
 * Pure helpers for the password reset flow. They run on the server (actions)
 * and in the browser (prefill), so they must not import server-only modules.
 */

export const MIN_PASSWORD_LENGTH = 8

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_EMAIL_LENGTH = 254

export function isValidEmail(email: string): boolean {
  const value = email.trim()
  return value.length > 0 && value.length <= MAX_EMAIL_LENGTH && EMAIL_PATTERN.test(value)
}

/**
 * Returns the first problem with the new-password form, or null when the input
 * can be sent to the backend. Messages are customer-facing.
 */
export function validateNewPassword(input: {
  email: string
  password: string
  confirm: string
  token: string
}): string | null {
  if (!input.token.trim()) {
    return "This reset link is missing or invalid. Request a new one."
  }

  if (!isValidEmail(input.email)) {
    return "Enter a valid email address."
  }

  if (input.password.trim().length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters.`
  }

  if (input.password !== input.confirm) {
    return "The passwords don't match."
  }

  return null
}

/**
 * Reads the `entity_id` claim from a reset token's JWT payload so the email
 * field can be prefilled. The signature is NOT verified here; the backend
 * checks the token when the password is updated. Returns "" when anything is
 * missing or malformed.
 */
export function emailFromResetToken(token: string): string {
  const payloadSegment = token.split(".")[1]
  if (!payloadSegment) {
    return ""
  }

  try {
    const base64 = payloadSegment.replace(/-/g, "+").replace(/_/g, "/")
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4)
    const binary = atob(padded)
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    const payload: unknown = JSON.parse(new TextDecoder().decode(bytes))

    if (payload && typeof payload === "object" && "entity_id" in payload) {
      const entityId = (payload as { entity_id: unknown }).entity_id
      return typeof entityId === "string" ? entityId : ""
    }
    return ""
  } catch {
    return ""
  }
}
