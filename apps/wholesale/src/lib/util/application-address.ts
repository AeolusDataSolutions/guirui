import type {
  StripeAddressElementChangeEvent,
  StripeAddressElementOptions,
} from "@stripe/stripe-js"
import { applicationCountries } from "./application-input.ts"

export type ApplicationAddressFields = {
  name: string
  address: string
  city: string
  state: string
  zip: string
  country: string
}

type ApplicationCountry = (typeof applicationCountries)[number]

const toApplicationCountry = (raw?: string | null): ApplicationCountry | "" => {
  const code = raw?.trim().toLowerCase()
  return applicationCountries.find((c) => c === code) ?? ""
}

export function mapStripeAddressToApplication(
  value: StripeAddressElementChangeEvent["value"]
): ApplicationAddressFields {
  const address =
    value.address ?? ({} as StripeAddressElementChangeEvent["value"]["address"])
  const country = toApplicationCountry(address.country)
  const state = address.state?.trim() ?? ""
  const street = [address.line1, address.line2]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ")

  return {
    name: value.name?.trim() ?? "",
    address: street,
    city: address.city?.trim() ?? "",
    // Stripe returns 2-letter codes for US/CA; normalise case so it is consistent.
    state: country && state.length === 2 ? state.toUpperCase() : state,
    zip: address.postal_code?.trim() ?? "",
    country,
  }
}

export function applicationAddressDefaults(
  fields: Partial<ApplicationAddressFields>
): StripeAddressElementOptions["defaultValues"] {
  return {
    name: fields.name?.trim() || undefined,
    address: {
      line1: fields.address?.trim() || undefined,
      city: fields.city?.trim() || undefined,
      state: fields.state?.trim() || undefined,
      postal_code: fields.zip?.trim() || undefined,
      country: (toApplicationCountry(fields.country) || "us").toUpperCase(),
    },
  }
}
