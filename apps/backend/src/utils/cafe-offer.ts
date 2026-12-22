import { randomBytes } from "crypto"

/**
 * Café sample-box offers from outreach (LEON-557).
 *
 * Each café gets its own link, /us|ca/apply/<token>, that opens today's
 * wholesale application form with its business details filled in. The token
 * is random (96 bits), so links can't be guessed or enumerated. While a link is
 * open (not expired, not yet claimed), whoever applies through it is approved
 * at once, whatever email they use, and claims it: one link, one company. An
 * address that already belongs to a company is not approved again. When the
 * company is approved, it gets its own one-time sample box code, applied
 * automatically to its cart.
 */

export const CAFE_OFFER_TTL_DAYS = 60

/** 12 random bytes in base64url: always 16 characters. */
const TOKEN_BYTES = 12
export const CAFE_OFFER_TOKEN_PATTERN = /^[A-Za-z0-9_-]{16}$/

/** Promotion metadata and context, shared by the code, the hook and tests. */
export const CAFE_OFFER_PURPOSE = "cafe-offer-sample-box"
/** Custom promotion context attribute: the company id of the cart's buyer. */
export const CAFE_OFFER_COMPANY_ATTRIBUTE = "cafe_offer_company"

const SECONDS_PER_DAY = 86400

export function generateCafeOfferToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url")
}

export function isCafeOfferToken(value: unknown): value is string {
  return typeof value === "string" && CAFE_OFFER_TOKEN_PATTERN.test(value)
}

export function cafeOfferExpiry(now = new Date(), ttlDays = CAFE_OFFER_TTL_DAYS): Date {
  return new Date(now.getTime() + Math.round(ttlDays * SECONDS_PER_DAY) * 1000)
}

type OfferState = {
  expires_at: Date | string
  company_id?: string | null
}

export type CafeOfferStatus = "open" | "expired" | "claimed"

/** Whether a stored offer can still be used to apply. */
export function cafeOfferStatus(offer: OfferState, now = new Date()): CafeOfferStatus {
  if (offer.company_id) return "claimed"
  return new Date(offer.expires_at).getTime() <= now.getTime() ? "expired" : "open"
}

export type CafeOfferPrefill = {
  country: "us" | "ca"
  business_name: string
  address: string | null
  city: string | null
  state: string | null
  zip: string | null
  website_or_social: string | null
}

type StoredOffer = CafeOfferPrefill & { email?: string | null }

/**
 * What the public lookup returns: the business details the café published
 * itself. The email we wrote to is left out on purpose.
 */
export function cafeOfferPrefill(offer: StoredOffer): CafeOfferPrefill {
  return {
    country: offer.country,
    business_name: offer.business_name,
    address: offer.address ?? null,
    city: offer.city ?? null,
    state: offer.state ?? null,
    zip: offer.zip ?? null,
    website_or_social: offer.website_or_social ?? null,
  }
}

/** A readable, unguessable code, e.g. GR-BOX-7KQ2M9XA. */
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
export function generateCafeOfferCode(length = 8): string {
  const bytes = randomBytes(length)
  let suffix = ""
  for (const byte of bytes) {
    suffix += CODE_ALPHABET[byte % CODE_ALPHABET.length]
  }
  return `GR-BOX-${suffix}`
}

export const normalizeEmail = (value: string | null | undefined) =>
  (value ?? "").trim().toLowerCase()

export type CafeOfferInputRow = {
  external_id?: string | null
  country: "us" | "ca"
  business_name: string
  address?: string | null
  city?: string | null
  state?: string | null
  zip?: string | null
  website_or_social?: string | null
  email: string
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_TEXT = 300

const cleanText = (value: unknown): string | null => {
  if (typeof value !== "string") return null
  const text = value.trim()
  return text ? text.slice(0, MAX_TEXT) : null
}

/** Checks one input row for the bulk script. Returns the row or a reason. */
export function parseCafeOfferRow(
  raw: Record<string, unknown>,
): { ok: true; row: CafeOfferInputRow } | { ok: false; reason: string } {
  const country = cleanText(raw.country)?.toLowerCase()
  if (country !== "us" && country !== "ca") {
    return { ok: false, reason: "country must be us or ca" }
  }
  const businessName = cleanText(raw.business_name)
  if (!businessName) return { ok: false, reason: "business_name is required" }
  const email = normalizeEmail(cleanText(raw.email))
  if (!EMAIL_PATTERN.test(email)) return { ok: false, reason: "email is not valid" }

  return {
    ok: true,
    row: {
      external_id: cleanText(raw.external_id),
      country,
      business_name: businessName,
      address: cleanText(raw.address),
      city: cleanText(raw.city),
      state: cleanText(raw.state),
      zip: cleanText(raw.zip),
      website_or_social: cleanText(raw.website_or_social),
      email,
    },
  }
}
