"use client"

import { addCustomerAddress, updateCustomerAddress } from "@lib/data/customer"
import {
  isAddressFieldsComplete,
  type MedusaAddressFields,
} from "@lib/util/stripe-address"
import type { HttpTypes } from "@medusajs/types"
import CountrySelect from "@modules/checkout/components/country-select"
import StripeAddressField from "@modules/checkout/components/stripe-address-field"
import Input from "@modules/common/components/input"
import NativeSelect from "@modules/common/components/native-select"
import { useActionState, useState } from "react"

type AddressResult = { success: boolean; error: string | null }

export function useAddressAction(addressId?: string, isDefaultBilling = false) {
  return useActionState(
    async (_previous: AddressResult, data: FormData) => {
      // Stripe is in an iframe, so native required-field validation only covers
      // the manual inputs. Check the submitted values in both modes.
      const read = (name: string) => String(data.get(name) ?? "")
      if (
        !isAddressFieldsComplete({
          first_name: read("first_name"),
          last_name: read("last_name"),
          address_1: read("address_1"),
          city: read("city"),
          postal_code: read("postal_code"),
          country_code: read("country_code"),
        })
      ) {
        return {
          success: false,
          error: "Please complete your name and address before saving.",
        }
      }

      return addressId
        ? updateCustomerAddress({ addressId }, data)
        : addCustomerAddress({ isDefaultBilling }, data)
    },
    { success: false, error: null }
  )
}

type AddressFieldsProps = {
  address?: HttpTypes.StoreCustomerAddress
  regions: HttpTypes.StoreRegion[]
  /** The billing address editor in the profile. */
  billing?: boolean
  /** Used when there is no saved address yet. */
  defaults?: {
    first_name?: string | null
    last_name?: string | null
    phone?: string | null
  }
}

/**
 * Account address inputs. Every value is controlled, so a draft survives the
 * switch to manual entry and the form reset React runs after a failed save.
 */
export default function AddressFields({
  address,
  regions,
  billing = false,
  defaults,
}: AddressFieldsProps) {
  const countries = regions.flatMap((region) => region.countries ?? [])
  const [fields, setFields] = useState<MedusaAddressFields>(() => ({
    first_name: address?.first_name ?? defaults?.first_name ?? "",
    last_name: address?.last_name ?? defaults?.last_name ?? "",
    address_1: address?.address_1 ?? "",
    address_2: address?.address_2 ?? "",
    city: address?.city ?? "",
    province: address?.province ?? "",
    postal_code: address?.postal_code ?? "",
    country_code: address?.country_code ?? countries[0]?.iso_2 ?? "us",
  }))
  const [company, setCompany] = useState(address?.company ?? "")
  const [phone, setPhone] = useState(address?.phone ?? defaults?.phone ?? "")

  // Stripe would silently replace a saved country it isn't allowed to offer.
  const savedCountry = address?.country_code
  const unlistedCountry =
    savedCountry && !countries.some(({ iso_2 }) => iso_2 === savedCountry)
      ? savedCountry
      : null

  const allowedCountries = Array.from(
    new Set(
      countries.flatMap(({ iso_2 }) => (iso_2 ? [iso_2.toUpperCase()] : []))
    )
  )

  const prefix = billing ? "billing-" : ""
  const field = (name: keyof MedusaAddressFields) => ({
    name,
    value: fields[name],
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
    ) => {
      const value = event.target.value
      setFields((previous) => ({ ...previous, [name]: value }))
    },
  })
  const unlistedOption = unlistedCountry && (
    <option value={unlistedCountry}>{unlistedCountry.toUpperCase()}</option>
  )

  const manual = (
    <>
      <div className="grid grid-cols-2 gap-x-2">
        <Input
          {...field("first_name")}
          label="First name"
          required
          autoComplete="given-name"
          data-testid={`${prefix}first-name-input`}
        />
        <Input
          {...field("last_name")}
          label="Last name"
          required
          autoComplete="family-name"
          data-testid={`${prefix}last-name-input`}
        />
      </div>
      <Input
        {...field("address_1")}
        label="Address"
        required
        autoComplete="address-line1"
        data-testid={`${prefix}address-1-input`}
      />
      <Input
        {...field("address_2")}
        label="Apartment, suite, etc."
        autoComplete="address-line2"
        data-testid={`${prefix}address-2-input`}
      />
      <div className="grid grid-cols-[144px_1fr] gap-x-2">
        <Input
          {...field("postal_code")}
          label="Postal code"
          required
          autoComplete="postal-code"
          data-testid={
            billing ? "billing-postcal-code-input" : "postal-code-input"
          }
        />
        <Input
          {...field("city")}
          label="City"
          required
          autoComplete="address-level2"
          data-testid={`${prefix}city-input`}
        />
      </div>
      <Input
        {...field("province")}
        label={billing ? "Province" : "Province / State"}
        autoComplete="address-level1"
        data-testid={billing ? "billing-province-input" : "state-input"}
      />
      {billing ? (
        <NativeSelect
          {...field("country_code")}
          autoComplete="country"
          required
          data-testid="billing-country-code-select"
        >
          <option value="">-</option>
          {unlistedOption}
          {countries.map(({ iso_2, display_name }) => (
            <option key={iso_2} value={iso_2}>
              {display_name}
            </option>
          ))}
        </NativeSelect>
      ) : (
        <CountrySelect
          {...field("country_code")}
          region={{
            ...regions[0],
            countries: unlistedCountry
              ? [
                  {
                    iso_2: unlistedCountry,
                    display_name: unlistedCountry.toUpperCase(),
                  } as HttpTypes.StoreRegionCountry,
                  ...countries,
                ]
              : countries,
          }}
          required
          autoComplete="country"
          data-testid="country-select"
        />
      )}
    </>
  )

  return (
    <>
      {unlistedCountry ? (
        manual
      ) : (
        <StripeAddressField
          mode={billing ? "billing" : "shipping"}
          {...(billing
            ? {
                allowedCountries,
                currencyCode:
                  fields.country_code.toLowerCase() === "ca" ? "cad" : "usd",
              }
            : { region: regions[0] })}
          fields={fields}
          onChange={setFields}
          fallback={manual}
        />
      )}
      <Input
        label="Company"
        name="company"
        autoComplete="organization"
        value={company}
        onChange={(event) => setCompany(event.target.value)}
        data-testid={`${prefix}company-input`}
      />
      <Input
        label="Phone"
        name="phone"
        type="tel"
        autoComplete="tel"
        required={billing}
        value={phone}
        onChange={(event) => setPhone(event.target.value)}
        data-testid={`${prefix}phone-input`}
      />
    </>
  )
}
