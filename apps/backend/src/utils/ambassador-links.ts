import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "crypto"
import { MedusaError } from "@medusajs/framework/utils"

/**
 * Signed, expiring links for self-service ambassador onboarding.
 *
 * Uses AES-256-GCM with HKDF-SHA256(ORDER_LINK_SECRET) and a dedicated salt
 * ("guirui-ambassador-links") so order tokens and ambassador invite tokens
 * cannot cross-verify.
 */

export const AMBASSADOR_INVITE_TTL_DAYS = 30
export const AMBASSADOR_STATUS_TTL_HOURS = 24

const MIN_SECRET_LENGTH = 32
const SECONDS_PER_DAY = 86400
const SECONDS_PER_HOUR = 3600
const LINK_VERSION = 0x01
const IV_LENGTH = 12
const TAG_LENGTH = 16
const KEY_LENGTH = 32
const MIN_TOKEN_BYTES = 1 + IV_LENGTH + TAG_LENGTH
const HKDF_SALT = "guirui-ambassador-links"
const STATUS_HKDF_SALT = "guirui-ambassador-status"
const HKDF_INFO = "v1"
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/
const EMAIL_HASH_PATTERN = /^[0-9a-f]{16}$/

export type AmbassadorLinkErrorReason =
  | "malformed"
  | "bad_signature"
  | "expired"
  | "missing_secret"

export class AmbassadorLinkError extends Error {
  reason: AmbassadorLinkErrorReason

  constructor(reason: AmbassadorLinkErrorReason, message: string) {
    super(message)
    this.name = "AmbassadorLinkError"
    this.reason = reason
    Object.setPrototypeOf(this, AmbassadorLinkError.prototype)
  }
}

type InviteLinkPayload = {
  k: "ambassador_invite"
  a: string
  e: string
  x: number
}

export type VerifiedAmbassadorInvite = {
  applicationId: string
  emailHash: string
  expiresAt: Date
}

type StatusLinkPayload = {
  k: "ambassador_status"
  m: string
  e: string
  x: number
}

export type VerifiedAmbassadorStatusLink = {
  ambassadorId: string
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

export function ambassadorEmailHash(email: string): string {
  return createHash("sha256")
    .update(email.trim().toLowerCase())
    .digest("hex")
    .slice(0, 16)
}

function resolveSecret(secret: string | undefined): string {
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new AmbassadorLinkError(
      "missing_secret",
      `ORDER_LINK_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters`
    )
  }
  return secret
}

function deriveKey(secret: string, salt: string = HKDF_SALT): Buffer {
  return Buffer.from(
    hkdfSync("sha256", secret, salt, HKDF_INFO, KEY_LENGTH)
  )
}

function expiryFrom(now: Date, ttlDays: number): number {
  return Math.floor(now.getTime() / 1000) + Math.round(ttlDays * SECONDS_PER_DAY)
}

function requireNonEmpty(value: string, field: string): void {
  if (!value || value.trim() === "") {
    throw new AmbassadorLinkError("malformed", `${field} is required`)
  }
}

export function signAmbassadorInviteLink(
  input: { applicationId: string; email: string },
  opts: SignOptions = {}
): string {
  requireNonEmpty(input.applicationId, "applicationId")
  requireNonEmpty(input.email, "email")
  const secret = resolveSecret(opts.secret ?? process.env.ORDER_LINK_SECRET)
  const now = opts.now ?? new Date()
  const ttlDays = opts.ttlDays ?? AMBASSADOR_INVITE_TTL_DAYS

  const payload: InviteLinkPayload = {
    k: "ambassador_invite",
    a: input.applicationId,
    e: ambassadorEmailHash(input.email),
    x: expiryFrom(now, ttlDays),
  }
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv("aes-256-gcm", deriveKey(secret), iv)
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(payload), "utf8"),
    cipher.final(),
  ])
  const tag = cipher.getAuthTag()
  return Buffer.concat([Buffer.from([LINK_VERSION]), iv, ciphertext, tag]).toString(
    "base64url"
  )
}

function decodeTokenBytes(token: string): Buffer {
  if (!token || !BASE64URL_PATTERN.test(token)) {
    throw new AmbassadorLinkError("malformed", "Invalid ambassador invite token format")
  }
  const bytes = Buffer.from(token, "base64url")
  if (bytes.length < MIN_TOKEN_BYTES) {
    throw new AmbassadorLinkError("malformed", "Ambassador invite token is too short")
  }
  if (bytes[0] !== LINK_VERSION) {
    throw new AmbassadorLinkError("malformed", "Unsupported ambassador invite token version")
  }
  return bytes
}

function openPayloadText(bytes: Buffer, secret: string, salt: string = HKDF_SALT): string {
  const iv = bytes.subarray(1, 1 + IV_LENGTH)
  const tag = bytes.subarray(bytes.length - TAG_LENGTH)
  const ciphertext = bytes.subarray(1 + IV_LENGTH, bytes.length - TAG_LENGTH)

  try {
    const decipher = createDecipheriv("aes-256-gcm", deriveKey(secret, salt), iv)
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8")
  } catch {
    throw new AmbassadorLinkError("bad_signature", "Ambassador invite signature failed")
  }
}

export function verifyAmbassadorInviteLink(
  token: string,
  opts: VerifyOptions = {}
): VerifiedAmbassadorInvite {
  const secret = resolveSecret(opts.secret ?? process.env.ORDER_LINK_SECRET)
  const now = opts.now ?? new Date()
  const bytes = decodeTokenBytes(token)

  let parsed: unknown
  try {
    parsed = JSON.parse(openPayloadText(bytes, secret))
  } catch (error) {
    if (error instanceof AmbassadorLinkError) throw error
    throw new AmbassadorLinkError("malformed", "Ambassador invite payload is not valid JSON")
  }

  if (!parsed || typeof parsed !== "object") {
    throw new AmbassadorLinkError("malformed", "Ambassador invite payload must be an object")
  }
  const p = parsed as Record<string, unknown>
  if (
    p.k !== "ambassador_invite" ||
    typeof p.a !== "string" ||
    !p.a.trim() ||
    typeof p.e !== "string" ||
    !EMAIL_HASH_PATTERN.test(p.e) ||
    typeof p.x !== "number" ||
    !Number.isFinite(p.x) ||
    p.x <= 0
  ) {
    throw new AmbassadorLinkError("malformed", "Ambassador invite payload is missing required fields")
  }

  const expiresAt = new Date(p.x * 1000)
  if (now.getTime() >= expiresAt.getTime()) {
    throw new AmbassadorLinkError("expired", "Ambassador invite link has expired")
  }

  return {
    applicationId: p.a,
    emailHash: p.e,
    expiresAt,
  }
}

export function ambassadorInviteMatchesEmail(
  link: VerifiedAmbassadorInvite,
  email: string
): boolean {
  return link.emailHash === ambassadorEmailHash(email)
}

/** Builds the storefront onboarding URL for an invited ambassador. */
export function ambassadorJoinUrl(token: string, countryCode?: string | null): string {
  const base = process.env.STOREFRONT_URL?.trim()
  if (!base || !/^https?:\/\//i.test(base)) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "STOREFRONT_URL is not set"
    )
  }
  const cc = (countryCode ?? "").trim().toLowerCase() === "ca" ? "ca" : "us"
  return `${base.replace(/\/+$/, "")}/${cc}/ambassadors/join/${encodeURIComponent(token)}`
}

/** Suggests a valid uppercase 3-32 char referral code from the applicant's name. */
export function suggestAmbassadorCode(name: string): string {
  const firstWord = (name || "").trim().split(/\s+/)[0] || ""
  const cleaned = firstWord.replace(/[^A-Za-z0-9]/g, "").toUpperCase()
  if (!cleaned) return "GUIRUI15"
  const base = cleaned.slice(0, 30)
  const candidate = `${base}15`
  return candidate.length >= 3 ? candidate.slice(0, 32) : "GUIRUI15"
}

/** Signs a 24-hour magic link token for an ambassador to check referrals and payouts. */
export function signAmbassadorStatusLink(
  input: { ambassadorId: string; email: string },
  opts: { secret?: string; now?: Date; ttlHours?: number } = {}
): string {
  requireNonEmpty(input.ambassadorId, "ambassadorId")
  requireNonEmpty(input.email, "email")
  const secret = resolveSecret(opts.secret ?? process.env.ORDER_LINK_SECRET)
  const now = opts.now ?? new Date()
  const ttlHours = opts.ttlHours ?? AMBASSADOR_STATUS_TTL_HOURS

  const payload: StatusLinkPayload = {
    k: "ambassador_status",
    m: input.ambassadorId,
    e: ambassadorEmailHash(input.email),
    x: Math.floor(now.getTime() / 1000) + Math.round(ttlHours * SECONDS_PER_HOUR),
  }
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv("aes-256-gcm", deriveKey(secret, STATUS_HKDF_SALT), iv)
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(payload), "utf8"),
    cipher.final(),
  ])
  const tag = cipher.getAuthTag()
  return Buffer.concat([Buffer.from([LINK_VERSION]), iv, ciphertext, tag]).toString(
    "base64url"
  )
}

export function verifyAmbassadorStatusLink(
  token: string,
  opts: VerifyOptions = {}
): VerifiedAmbassadorStatusLink {
  const secret = resolveSecret(opts.secret ?? process.env.ORDER_LINK_SECRET)
  const now = opts.now ?? new Date()
  const bytes = decodeTokenBytes(token)

  let parsed: unknown
  try {
    parsed = JSON.parse(openPayloadText(bytes, secret, STATUS_HKDF_SALT))
  } catch (error) {
    if (error instanceof AmbassadorLinkError) throw error
    throw new AmbassadorLinkError("malformed", "Ambassador status payload is not valid JSON")
  }

  if (!parsed || typeof parsed !== "object") {
    throw new AmbassadorLinkError("malformed", "Ambassador status payload must be an object")
  }
  const p = parsed as Record<string, unknown>
  if (
    p.k !== "ambassador_status" ||
    typeof p.m !== "string" ||
    !p.m.trim() ||
    typeof p.e !== "string" ||
    !EMAIL_HASH_PATTERN.test(p.e) ||
    typeof p.x !== "number" ||
    !Number.isFinite(p.x) ||
    p.x <= 0
  ) {
    throw new AmbassadorLinkError("malformed", "Ambassador status payload is missing required fields")
  }

  const expiresAt = new Date(p.x * 1000)
  if (now.getTime() >= expiresAt.getTime()) {
    throw new AmbassadorLinkError("expired", "Ambassador status link has expired")
  }

  return {
    ambassadorId: p.m,
    emailHash: p.e,
    expiresAt,
  }
}

export function ambassadorStatusMatchesEmail(
  link: VerifiedAmbassadorStatusLink,
  email: string
): boolean {
  return link.emailHash === ambassadorEmailHash(email)
}

export function ambassadorStatusUrl(token: string, countryCode?: string | null): string {
  const base = process.env.STOREFRONT_URL?.trim()
  if (!base || !/^https?:\/\//i.test(base)) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "STOREFRONT_URL is not set"
    )
  }
  const cc = (countryCode ?? "").trim().toLowerCase() === "ca" ? "ca" : "us"
  return `${base.replace(/\/+$/, "")}/${cc}/ambassadors/status/${encodeURIComponent(token)}`
}

export function ambassadorStatusRequestUrl(countryCode?: string | null): string {
  const base = process.env.STOREFRONT_URL?.trim()
  if (!base || !/^https?:\/\//i.test(base)) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "STOREFRONT_URL is not set"
    )
  }
  const cc = (countryCode ?? "").trim().toLowerCase() === "ca" ? "ca" : "us"
  return `${base.replace(/\/+$/, "")}/${cc}/ambassadors/status`
}
