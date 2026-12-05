import { MedusaError } from "@medusajs/framework/utils"
import { readSmtpConfig } from "../../email/smtp"
import { SubscriptionSignInDisabledError } from "./errors"

export const SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED =
  "SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED"

/** Runtime opt-in. Absent, empty and every value other than "true" are off. */
export function isSubscriptionEmailSignInEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED === "true"
}

export function assertSubscriptionEmailSignInEnabled(
  env: NodeJS.ProcessEnv = process.env,
): void {
  if (!isSubscriptionEmailSignInEnabled(env)) {
    throw new SubscriptionSignInDisabledError()
  }
}

/**
 * Validated at boot from medusa-config.ts. The feature needs shared Redis
 * state and a working service email transport; without them it must not start.
 */
export function assertSubscriptionEmailSignInConfig(
  env: NodeJS.ProcessEnv = process.env,
): void {
  if (!isSubscriptionEmailSignInEnabled(env)) {
    return
  }

  if (!env.REDIS_URL?.trim()) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED=true requires REDIS_URL for shared challenge state and rate limits.",
    )
  }

  if (!env.JWT_SECRET?.trim()) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED=true requires an explicit JWT_SECRET.",
    )
  }

  try {
    const smtp = readSmtpConfig(env)
    if (!smtp) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED=true requires SMTP_ENABLED=true and a valid SMTP configuration.",
      )
    }
  } catch (error) {
    if (error instanceof MedusaError) {
      throw error
    }

    // SmtpConfigError messages only name the setting that is missing or
    // malformed; they never include the secret value.
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED=true requires a valid SMTP configuration: ${
        error instanceof Error ? error.message : "invalid settings"
      }`,
    )
  }
}
