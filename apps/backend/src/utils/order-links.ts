import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "crypto"
import { MedusaError } from "@medusajs/framework/utils"

/**
 * Signed, expiring links for post-purchase emails (review and order help).
 *
 * Token format (contract 8.1): base64url(version(1) | iv(12) | ciphertext | tag(16)),
 * AES-256-GCM, key = HKDF-SHA256(ORDER_LINK_SECRET, salt "guirui-order-links", info "v1", 32 bytes).
 * The plaintext is a short-key JSON payload. The order id is encrypted, never shown
 * in the token, because Medusa treats the order id as a guest's access secret.
 * One base64url segment: no separator, so the storefront never sees a dot in the path.
 */

export const ORDER_LINK_TTL_DAYS = 180

const MIN_SECRET_LENGTH = 32
const SECONDS_PER_DAY = 86400
const ORDER_LINK_VERSION = 0x01
const IV_LENGTH = 12
const TAG_LENGTH = 16
const KEY_LENGTH = 32
const MIN_TOKEN_BYTES = 1 + IV_LENGTH + TAG_LENGTH
const HKDF_SALT = "guirui-order-links"
const HKDF_INFO = "v1"
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/
const EMAIL_HASH_PATTERN = /^[0-9a-f]{16}$/

export type OrderLinkErrorReason =
  | "malformed"
  | "bad_signature"
  | "expired"
  | "missing_secret"

export class OrderLinkError extends Error {
  reason: OrderLinkErrorReason

  constructor(reason: OrderLinkErrorReason, message: string) {
    super(message)
    this.name = "OrderLinkError"
    this.reason = reason
    Object.setPrototypeOf(this, OrderLinkError.prototype)
  }
}

type ReviewLinkPayload = {
  k: "review"
  o: string
  p: string
  e: string
  x: number
}

type HelpLinkPayload = {
  k: "help"
  o: string
  e: string
  x: number
}

export type VerifiedOrderLink =
  | {
      kind: "review"
      orderId: string
      productId: string
      emailHash: string
      expiresAt: Date
    }
  | {
      kind: "help"
      orderId: string
      emailHash: string
      expiresAt: Date
    }

type SignOptions = {
  secret?: string
  now?: Date
  ttlDays?: number
}

type VerifyOptions = {
  secret?: string
  now?: Date
}

export function emailHash(email: string): string {
  return createHash("sha256")
    .update(email.trim().toLowerCase())
    .digest("hex")
    .slice(0, 16)
}

function resolveSecret(secret: string | undefined): string {
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new OrderLinkError(
      "missing_secret",
      `ORDER_LINK_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters`
    )
  }
  return secret
}

function deriveKey(secret: string): Buffer {
  return Buffer.from(
    hkdfSync("sha256", secret, HKDF_SALT, HKDF_INFO, KEY_LENGTH)
  )
}

function expiryFrom(now: Date, ttlDays: number): number {
  return Math.floor(now.getTime() / 1000) + Math.round(ttlDays * SECONDS_PER_DAY)
}

function requireNonEmpty(value: string, field: string): void {
  if (!value || value.trim() === "") {
    throw new OrderLinkError("malformed", `${field} is required`)
  }
}

function encodeToken(payload: ReviewLinkPayload | HelpLinkPayload, secret: string): string {
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv("aes-256-gcm", deriveKey(secret), iv)
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(payload), "utf8"),
    cipher.final(),
  ])
  const tag = cipher.getAuthTag()
  return Buffer.concat([Buffer.from([ORDER_LINK_VERSION]), iv, ciphertext, tag]).toString(
    "base64url"
  )
}

export function signReviewLink(
  input: { orderId: string; productId: string; email: string },
  opts: SignOptions = {}
): string {
  requireNonEmpty(input.orderId, "orderId")
  requireNonEmpty(input.productId, "productId")
  requireNonEmpty(input.email, "email")
  const secret = resolveSecret(opts.secret ?? process.env.ORDER_LINK_SECRET)
  const now = opts.now ?? new Date()
  const ttlDays = opts.ttlDays ?? ORDER_LINK_TTL_DAYS

  return encodeToken(
    {
      k: "review",
      o: input.orderId,
      p: input.productId,
      e: emailHash(input.email),
      x: expiryFrom(now, ttlDays),
    },
    secret
  )
}

export function signHelpLink(
  input: { orderId: string; email: string },
  opts: SignOptions = {}
): string {
  requireNonEmpty(input.orderId, "orderId")
  requireNonEmpty(input.email, "email")
  const secret = resolveSecret(opts.secret ?? process.env.ORDER_LINK_SECRET)
  const now = opts.now ?? new Date()
  const ttlDays = opts.ttlDays ?? ORDER_LINK_TTL_DAYS

  return encodeToken(
    {
      k: "help",
      o: input.orderId,
      e: emailHash(input.email),
      x: expiryFrom(now, ttlDays),
    },
    secret
  )
}

/** Decodes the token to bytes and checks its outer shape. No key needed. */
function decodeTokenBytes(token: string): Buffer {
  if (!BASE64URL_PATTERN.test(token) || token.length % 4 === 1) {
    throw new OrderLinkError("malformed", "Token contains invalid characters")
  }
  const bytes = Buffer.from(token, "base64url")
  if (bytes.length < MIN_TOKEN_BYTES) {
    throw new OrderLinkError("malformed", "Token is too short")
  }
  if (bytes[0] !== ORDER_LINK_VERSION) {
    throw new OrderLinkError("malformed", "Unsupported link version")
  }
  return bytes
}

/** Authenticates and decrypts the payload. Any failure means the token was not made with this secret. */
function openPayloadText(bytes: Buffer, secret: string): string {
  const iv = bytes.subarray(1, 1 + IV_LENGTH)
  const ciphertext = bytes.subarray(1 + IV_LENGTH, bytes.length - TAG_LENGTH)
  const tag = bytes.subarray(bytes.length - TAG_LENGTH)
  try {
    const decipher = createDecipheriv("aes-256-gcm", deriveKey(secret), iv)
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8")
  } catch {
    throw new OrderLinkError("bad_signature", "Link could not be verified")
  }
}

function decodePayload(plaintext: string): Record<string, unknown> {
  let parsed: unknown
  try {
    parsed = JSON.parse(plaintext)
  } catch {
    throw new OrderLinkError("malformed", "Link payload is not JSON")
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new OrderLinkError("malformed", "Link payload is not an object")
  }
  return parsed as Record<string, unknown>
}

function readRequiredString(
  data: Record<string, unknown>,
  field: string
): string {
  const value = data[field]
  if (typeof value !== "string" || value === "") {
    throw new OrderLinkError("malformed", `Link payload is missing ${field}`)
  }
  return value
}

function readExpiry(data: Record<string, unknown>): number {
  const value = data.x
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) {
    throw new OrderLinkError("malformed", "Link payload has no valid expiry")
  }
  return value
}

function toVerifiedLink(data: Record<string, unknown>): VerifiedOrderLink {
  const orderId = readRequiredString(data, "o")
  const hash = readRequiredString(data, "e")
  if (!EMAIL_HASH_PATTERN.test(hash)) {
    throw new OrderLinkError("malformed", "Link payload has an invalid email hash")
  }
  const expiresAt = new Date(readExpiry(data) * 1000)

  if (data.k === "review") {
    return {
      kind: "review",
      orderId,
      productId: readRequiredString(data, "p"),
      emailHash: hash,
      expiresAt,
    }
  }
  if (data.k === "help") {
    return { kind: "help", orderId, emailHash: hash, expiresAt }
  }
  throw new OrderLinkError("malformed", "Unknown link kind")
}

export function verifyOrderLink(
  token: string,
  opts: VerifyOptions = {}
): VerifiedOrderLink {
  const secret = resolveSecret(opts.secret ?? process.env.ORDER_LINK_SECRET)
  const now = opts.now ?? new Date()
  const bytes = decodeTokenBytes(token)

  const link = toVerifiedLink(decodePayload(openPayloadText(bytes, secret)))
  if (now.getTime() >= link.expiresAt.getTime()) {
    throw new OrderLinkError("expired", "Link has expired")
  }
  return link
}

export function orderLinkMatchesEmail(
  link: VerifiedOrderLink,
  email: string
): boolean {
  return link.emailHash === emailHash(email)
}

/**
 * Builds an absolute storefront URL under the country prefix.
 * The country code is lowercased and defaults to "us".
 */
export function storefrontUrl(path: string, countryCode?: string | null): string {
  const base = process.env.STOREFRONT_URL
  if (!base) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "STOREFRONT_URL is not set"
    )
  }
  const cc = (countryCode ?? "").trim().toLowerCase() || "us"
  const normalizedBase = base.replace(/\/+$/, "")
  const normalizedPath = path.startsWith("/") ? path : `/${path}`
  return `${normalizedBase}/${cc}${normalizedPath}`
}

/**
 * Builds a link on the wholesale host: `${WHOLESALE_URL}/${country}${path}`.
 * Throws when WHOLESALE_URL is unset; callers omit the link instead of failing.
 */
export function wholesaleUrl(path: string, countryCode?: string | null): string {
  const base = process.env.WHOLESALE_URL
  if (!base) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "WHOLESALE_URL is not set"
    )
  }
  const cc = (countryCode ?? "").trim().toLowerCase() || "us"
  const normalizedBase = base.replace(/\/+$/, "")
  const normalizedPath = path.startsWith("/") ? path : `/${path}`
  return `${normalizedBase}/${cc}${normalizedPath}`
}

export function reviewUrl(
  token: string,
  countryCode?: string | null,
  rating?: number
): string {
  const url = storefrontUrl(`/review/${encodeURIComponent(token)}`, countryCode)
  if (rating !== undefined && Number.isInteger(rating) && rating >= 1 && rating <= 5) {
    return `${url}?rating=${rating}`
  }
  return url
}

export function helpUrl(token: string, countryCode?: string | null): string {
  return storefrontUrl(`/order/help/${encodeURIComponent(token)}`, countryCode)
}
