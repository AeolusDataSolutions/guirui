import type { Address } from "./types"

/** Address fields as Medusa carts and orders carry them. */
export type RawAddress = {
  country_code?: string | null
  /** Free text from the storefront: "CA", "ca", "us-ca" or a full state name. */
  province_code?: string | null
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  postal_code?: string | null
}

/** True when the country code is the United States, in any case. */
export function isUsCountry(countryCode: string | null | undefined): boolean {
  return typeof countryCode === "string" && countryCode.trim().toLowerCase() === "us"
}

/**
 * Normalizes the storefront's free-text province into a state code.
 * Takes the segment after the last dash and uppercases it, so "us-ca", "CA" and
 * "ca" all become "CA". A full name passes through uppercased. Returns an empty
 * string when nothing usable is given.
 */
export function normalizeState(province: string | null | undefined): string {
  if (typeof province !== "string") {
    return ""
  }
  const segments = province.trim().split("-")
  return (segments[segments.length - 1] ?? "").trim().toUpperCase()
}

function optionalText(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

/**
 * Returns the US address Stripe needs, or null when tax cannot be calculated:
 * not a US address, no postal code, or no state.
 */
export function toUsAddress(address: RawAddress): Address | null {
  const postalCode = optionalText(address.postal_code)
  const state = normalizeState(address.province_code)
  if (!isUsCountry(address.country_code) || !postalCode || !state) {
    return null
  }
  return {
    line1: optionalText(address.address_1),
    line2: optionalText(address.address_2),
    city: optionalText(address.city),
    state,
    postalCode,
    country: "US",
  }
}
