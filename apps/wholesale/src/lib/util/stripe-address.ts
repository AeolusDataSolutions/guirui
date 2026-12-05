import type {
  StripeAddressElementChangeEvent,
  StripeAddressElementOptions,
} from "@stripe/stripe-js"

export type MedusaAddressFields = {
  first_name: string
  last_name: string
  address_1: string
  address_2: string
  city: string
  province: string
  postal_code: string
  country_code: string
}

const DEFAULT_ALLOWED_COUNTRIES = ["US", "CA"]

export function allowedCountriesForRegion(
  region?: { countries?: { iso_2?: string | null }[] | null } | null
): string[] {
  const codes = Array.from(
    new Set(
      (region?.countries ?? [])
        .map((country) => country.iso_2?.trim().toUpperCase())
        .filter((code): code is string => !!code && /^[A-Z]{2}$/.test(code))
    )
  )

  return codes.length > 0 ? codes : DEFAULT_ALLOWED_COUNTRIES
}

export function splitFullName(name?: string | null): {
  firstName: string
  lastName: string
} {
  const trimmed = name?.trim() ?? ""
  if (!trimmed) {
    return { firstName: "", lastName: "" }
  }

  const spaceIndex = trimmed.search(/\s+/)
  if (spaceIndex === -1) {
    return { firstName: trimmed, lastName: "" }
  }

  return {
    firstName: trimmed.slice(0, spaceIndex).trim(),
    lastName: trimmed.slice(spaceIndex).trim(),
  }
}

export function mapStripeAddressToMedusa(
  value: StripeAddressElementChangeEvent["value"]
): MedusaAddressFields {
  const fallbackName = splitFullName(value.name)
  const first_name = value.firstName?.trim() || fallbackName.firstName
  const last_name = value.lastName?.trim() || fallbackName.lastName

  return {
    first_name,
    last_name,
    address_1: value.address.line1?.trim() ?? "",
    address_2: value.address.line2?.trim() ?? "",
    city: value.address.city?.trim() ?? "",
    province: value.address.state?.trim() ?? "",
    postal_code: value.address.postal_code?.trim() ?? "",
    country_code: value.address.country?.trim().toLowerCase() ?? "",
  }
}

export function toStripeAddressDefaults(
  fields: Partial<MedusaAddressFields>,
  allowedCountries: readonly string[] = DEFAULT_ALLOWED_COUNTRIES
): StripeAddressElementOptions["defaultValues"] {
  const rawCountry = fields.country_code?.trim().toUpperCase()
  const country =
    rawCountry && allowedCountries.includes(rawCountry)
      ? rawCountry
      : allowedCountries[0] ?? "US"

  return {
    firstName: fields.first_name?.trim() || undefined,
    lastName: fields.last_name?.trim() || undefined,
    address: {
      line1: fields.address_1?.trim() || undefined,
      line2: fields.address_2?.trim() || undefined,
      city: fields.city?.trim() || undefined,
      state: fields.province?.trim() || undefined,
      postal_code: fields.postal_code?.trim() || undefined,
      country,
    },
  }
}

export function isAddressFieldsComplete(
  fields: Partial<MedusaAddressFields>
): boolean {
  return Boolean(
    fields.first_name?.trim() &&
      fields.last_name?.trim() &&
      fields.address_1?.trim() &&
      fields.city?.trim() &&
      fields.postal_code?.trim() &&
      fields.country_code?.trim()
  )
}
