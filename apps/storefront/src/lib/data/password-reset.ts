"use server"

import { sdk } from "@lib/config"
import {
  isValidEmail,
  validateNewPassword,
} from "@modules/account/components/reset-password/validation"

export type PasswordResetState =
  | { state: "sent" }
  | { state: "updated" }
  | { state: "error"; error: string; email?: string }
  | null

/** Two-letter storefront country code, or "us" when the value is missing or malformed. */
const readCountryCode = (value: FormDataEntryValue | null): string => {
  const code = String(value ?? "").trim().toLowerCase()
  return /^[a-z]{2}$/.test(code) ? code : "us"
}

/**
 * Asks the backend to email a reset link. Always reports success once the
 * address is well formed, so the response never reveals whether an account
 * exists for that email. The country code goes in metadata so the emailed
 * link opens the right country's storefront.
 */
export async function requestPasswordReset(
  _currentState: unknown,
  formData: FormData
): Promise<PasswordResetState> {
  const email = String(formData.get("email") ?? "").trim()
  const countryCode = readCountryCode(formData.get("country_code"))

  if (!isValidEmail(email)) {
    return { state: "error", error: "Enter a valid email address.", email }
  }

  try {
    await sdk.auth.resetPassword("customer", "emailpass", {
      identifier: email,
      metadata: { country_code: countryCode },
    })
  } catch {
    // Deliberately swallowed: a failure here must look the same as a success
    // to the customer. The backend logs the cause.
    console.warn("Password reset request did not complete")
  }

  return { state: "sent" }
}

/** Sets the new password using the token from the reset email. */
export async function completePasswordReset(
  _currentState: unknown,
  formData: FormData
): Promise<PasswordResetState> {
  const input = {
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
    confirm: String(formData.get("confirm_password") ?? ""),
    token: String(formData.get("token") ?? ""),
  }

  // The email is kept on error; passwords are never echoed back to the page.
  const problem = validateNewPassword(input)
  if (problem) {
    return { state: "error", error: problem, email: input.email }
  }

  try {
    await sdk.auth.updateProvider(
      "customer",
      "emailpass",
      { email: input.email, password: input.password },
      input.token
    )
  } catch {
    return {
      state: "error",
      error:
        "We couldn't update your password. The link may have expired or already been used. Request a new one.",
      email: input.email,
    }
  }

  return { state: "updated" }
}
