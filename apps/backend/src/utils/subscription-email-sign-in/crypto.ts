import { createHmac, randomInt, timingSafeEqual } from "node:crypto"
import type { ConfigModule, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { normalizeEmail } from "./email"
import { SubscriptionSignInUnavailableError } from "./errors"

/**
 * The Medusa JWT secret is reused as the HMAC key, with a purpose string
 * derived per use. No extra secret has to be configured.
 */
function derivePurposeKey(secret: string, purpose: string): Buffer {
  return createHmac("sha256", secret)
    .update(`guirui:subscription-email-sign-in:${purpose}`)
    .digest()
}

/**
 * Redis keys must not contain the raw email. This keyed digest is also what
 * separates two addresses with the same-looking local part.
 */
export function subscriptionSignInEmailKey(secret: string, email: string): string {
  return createHmac("sha256", derivePurposeKey(secret, "email-key:v1"))
    .update(normalizeEmail(email))
    .digest("hex")
}

/**
 * Only this keyed digest is stored. It binds the six-digit code to the address
 * and cannot be reversed to the code without the JWT secret.
 */
export function subscriptionSignInCodeDigest(
  secret: string,
  email: string,
  code: string,
): string {
  return createHmac("sha256", derivePurposeKey(secret, "code:v1"))
    .update(`${normalizeEmail(email)}\n${code}`)
    .digest("hex")
}

export function subscriptionSignInDigestMatches(
  actualHex: string,
  expectedHex: string,
): boolean {
  const actual = Buffer.from(actualHex, "hex")
  const expected = Buffer.from(expectedHex, "hex")

  if (actual.length === 0 || actual.length !== expected.length) {
    return false
  }

  return timingSafeEqual(actual, expected)
}

/** A uniformly distributed six-digit numeric code, including leading zeros. */
export function generateSubscriptionSignInCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0")
}

export function resolveSubscriptionSignInSecret(container: MedusaContainer): string {
  const config = container.resolve<ConfigModule>(
    ContainerRegistrationKeys.CONFIG_MODULE,
  )
  const secret = config.projectConfig?.http?.jwtSecret

  if (!secret) {
    throw new SubscriptionSignInUnavailableError()
  }

  return typeof secret === "string" ? secret : secret.toString()
}
