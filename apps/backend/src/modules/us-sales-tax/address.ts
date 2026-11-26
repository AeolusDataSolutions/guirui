import type { Address } from "./types"

/** Address fields as Medusa carts and orders carry them. */
export type RawAddress = {
  country_code?: string | null
  /** Free text from the storefront: "CA", "ca", "us-ca", "California" or anything else. */
  province_code?: string | null
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  postal_code?: string | null
}

/**
 * US state, DC and territory names (lowercase, single-spaced) to their codes.
 * The storefront's State / Province field is free text, so full names are common.
 */
export const US_STATE_CODES: Readonly<Record<string, string>> = {
  alabama: "AL",
  alaska: "AK",
  arizona: "AZ",
  arkansas: "AR",
  california: "CA",
  colorado: "CO",
  connecticut: "CT",
  delaware: "DE",
  florida: "FL",
  georgia: "GA",
  hawaii: "HI",
  idaho: "ID",
  illinois: "IL",
  indiana: "IN",
  iowa: "IA",
  kansas: "KS",
  kentucky: "KY",
  louisiana: "LA",
  maine: "ME",
  maryland: "MD",
  massachusetts: "MA",
  michigan: "MI",
  minnesota: "MN",
  mississippi: "MS",
  missouri: "MO",
  montana: "MT",
  nebraska: "NE",
  nevada: "NV",
  "new hampshire": "NH",
  "new jersey": "NJ",
  "new mexico": "NM",
  "new york": "NY",
  "north carolina": "NC",
  "north dakota": "ND",
  ohio: "OH",
  oklahoma: "OK",
  oregon: "OR",
  pennsylvania: "PA",
  "rhode island": "RI",
  "south carolina": "SC",
  "south dakota": "SD",
  tennessee: "TN",
  texas: "TX",
  utah: "UT",
  vermont: "VT",
  virginia: "VA",
  washington: "WA",
  "west virginia": "WV",
  wisconsin: "WI",
  wyoming: "WY",
  "district of columbia": "DC",
  "washington dc": "DC",
  "puerto rico": "PR",
  guam: "GU",
  "virgin islands": "VI",
  "us virgin islands": "VI",
  "u.s. virgin islands": "VI",
  "american samoa": "AS",
  "northern mariana islands": "MP",
}

const KNOWN_CODES: ReadonlySet<string> = new Set(Object.values(US_STATE_CODES))

/** True when the country code is the United States, in any case. */
export function isUsCountry(countryCode: string | null | undefined): boolean {
  return typeof countryCode === "string" && countryCode.trim().toLowerCase() === "us"
}

/**
 * Turns the storefront's free-text province into a US state code, or undefined.
 * Takes the segment after the last dash ("us-ca" gives "ca"), then accepts a
 * two-letter state, DC or territory code, or a full name. Anything else is
 * dropped, so Stripe derives the state from the ZIP instead of rejecting
 * garbage.
 */
export function normalizeState(province: string | null | undefined): string | undefined {
  if (typeof province !== "string") {
    return undefined
  }
  const segments = province.trim().replace(/\s+/g, " ").split("-")
  const segment = (segments[segments.length - 1] ?? "").trim()
  if (!segment) {
    return undefined
  }

  const upper = segment.toUpperCase()
  if (KNOWN_CODES.has(upper)) {
    return upper
  }
  return US_STATE_CODES[segment.toLowerCase()]
}

function optionalText(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

/** Longest address text accepted before the address is treated as garbage. */
const MAX_ADDRESS_TEXT_LENGTH = 100

/** A five-digit ZIP, optionally with the four-digit extension. */
const US_ZIP_PATTERN = /^\d{5}(-\d{4})?$/

function tooLong(...values: Array<string | null | undefined>): boolean {
  return values.some((value) => (value?.trim().length ?? 0) > MAX_ADDRESS_TEXT_LENGTH)
}

/**
 * Returns the US address Stripe needs, or null when tax cannot be calculated:
 * not a US address, a ZIP that is not 5 digits (or ZIP+4), or address text
 * longer than 100 characters. Rejecting those here also keeps garbage from
 * costing a Stripe request. The state is optional because Stripe can derive it
 * from the ZIP.
 */
export function toUsAddress(address: RawAddress): Address | null {
  const postalCode = optionalText(address.postal_code)
  if (!isUsCountry(address.country_code) || !postalCode || !US_ZIP_PATTERN.test(postalCode)) {
    return null
  }
  if (tooLong(address.address_1, address.address_2, address.city, address.province_code)) {
    return null
  }
  return {
    line1: optionalText(address.address_1),
    line2: optionalText(address.address_2),
    city: optionalText(address.city),
    state: normalizeState(address.province_code),
    postalCode,
    country: "US",
  }
}
