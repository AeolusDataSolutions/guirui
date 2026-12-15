import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "crypto"
import type { ConfigModule, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

/**
 * Encrypted, expiring links that pre-approve a wholesale applicant.
 *
 * AES-256-GCM with a key derived from jwtSecret by HKDF-SHA256 under a salt
 * of its own, so these tokens cannot cross-verify with any other use of the
 * secret. The token carries the invited email without exposing it in the URL.
 * Only the invited mailbox receives the link, so holding it shows ownership of
 * that address.
 */

export const WHOLESALE_INVITE_TTL_DAYS = 30

const SECONDS_PER_DAY = 86400
const LINK_VERSION = 0x01
const IV_LENGTH = 12
const TAG_LENGTH = 16
const KEY_LENGTH = 32
const MIN_TOKEN_BYTES = 1 + IV_LENGTH + TAG_LENGTH
const HKDF_SALT = "guirui-wholesale-invite"
const HKDF_INFO = "v1"
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/

type InvitePayload = { e: string; x: number }

export type WholesaleInviteResult =
  | { status: "valid"; email: string }
  | { status: "expired" }
  | { status: "invalid" }

const INVALID: WholesaleInviteResult = { status: "invalid" }

function deriveKey(secret: string): Buffer {
  if (!secret) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "The JWT secret is not configured",
    )
  }
  return Buffer.from(
    hkdfSync("sha256", secret, HKDF_SALT, HKDF_INFO, KEY_LENGTH),
  )
}

export function signWholesaleInvite(
  email: string,
  opts: { secret: string; now?: Date; ttlDays?: number },
): string {
  const invited = email.trim().toLowerCase()
  if (!invited) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "An email is required to create an invitation",
    )
  }
  const now = opts.now ?? new Date()
  const ttlDays = opts.ttlDays ?? WHOLESALE_INVITE_TTL_DAYS
  const payload: InvitePayload = {
    e: invited,
    x: Math.floor(now.getTime() / 1000) + Math.round(ttlDays * SECONDS_PER_DAY),
  }
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv("aes-256-gcm", deriveKey(opts.secret), iv)
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(payload), "utf8"),
    cipher.final(),
  ])
  return Buffer.concat([
    Buffer.from([LINK_VERSION]),
    iv,
    ciphertext,
    cipher.getAuthTag(),
  ]).toString("base64url")
}

/** The payload of an authentic token, or null for anything else. */
function openPayload(token: string, key: Buffer): InvitePayload | null {
  if (!BASE64URL_PATTERN.test(token)) return null
  const bytes = Buffer.from(token, "base64url")
  if (bytes.length < MIN_TOKEN_BYTES || bytes[0] !== LINK_VERSION) return null

  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      key,
      bytes.subarray(1, 1 + IV_LENGTH),
    )
    decipher.setAuthTag(bytes.subarray(bytes.length - TAG_LENGTH))
    const text = Buffer.concat([
      decipher.update(bytes.subarray(1 + IV_LENGTH, bytes.length - TAG_LENGTH)),
      decipher.final(),
    ]).toString("utf8")
    const parsed = JSON.parse(text) as Partial<InvitePayload> | null
    return typeof parsed?.e === "string" && typeof parsed.x === "number"
      ? { e: parsed.e, x: parsed.x }
      : null
  } catch {
    return null
  }
}

export function verifyWholesaleInvite(
  token: string,
  opts: { secret: string; now?: Date },
): WholesaleInviteResult {
  const payload = openPayload(token, deriveKey(opts.secret))
  if (!payload) return INVALID

  const now = opts.now ?? new Date()
  if (now.getTime() >= payload.x * 1000) return { status: "expired" }

  return { status: "valid", email: payload.e }
}

export function resolveWholesaleInviteSecret(
  container: MedusaContainer,
): string {
  const config = container.resolve<ConfigModule>(
    ContainerRegistrationKeys.CONFIG_MODULE,
  )
  const secret = config.projectConfig?.http?.jwtSecret
  if (!secret) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "The JWT secret is not configured",
    )
  }
  return secret.toString()
}
