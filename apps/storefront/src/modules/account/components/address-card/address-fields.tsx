"use client"

import { addCustomerAddress, updateCustomerAddress } from "@lib/data/customer"
import {
  isAddressFieldsComplete,
  type MedusaAddressFields,
} from "@lib/util/stripe-address"
import type { HttpTypes } from "@medusajs/types"
import StripeAddressField from "@modules/checkout/components/stripe-address-field"
import Input from "@modules/common/components/input"
import NativeSelect from "@modules/common/components/native-select"
import { useActionState, useState } from "react"

type AddressResult = { success: boolean; error: string | null }

export function useAddressAction(addressId?: string, billing = false) {
  return useActionState(
    async (_previous: AddressResult, data: FormData) => {
      // Stripe is in an iframe, so native required-field validation only runs
      // for the manual inputs. Check the submitted values in both modes.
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
        : addCustomerAddress({ isDefaultBilling: billing }, data)
    },
    { success: false, error: null }
  )
}

type AddressFieldsProps = {
  address?: HttpTypes.StoreCustomerAddress
  regions: HttpTypes.StoreRegion[]
  billing?: boolean
  phone?: string | null
}

export default function AddressFields({
  address,
  regions,
  billing = false,
  phone,
}: AddressFieldsProps) {
  const countries = regions.flatMap((region) => region.countries ?? [])
  const country =
    address?.country_code?.toLowerCase() || countries[0]?.iso_2 || ""
  const region = regions.find((item) =>
    item.countries?.some((item) => item.iso_2 === country)
  )
  const [fields, setFields] = useState<MedusaAddressFields>({
    first_name: address?.first_name ?? "",
    last_name: address?.last_name ?? "",
    address_1: address?.address_1 ?? "",
    address_2: address?.address_2 ?? "",
    city: address?.city ?? "",
    province: address?.province ?? "",
    postal_code: address?.postal_code ?? "",
    country_code: country,
  })
  const [company, setCompany] = useState(address?.company ?? "")
  const [number, setNumber] = useState(address?.phone ?? phone ?? "")
  const prefix = billing ? "billing-" : ""
  const input = (name: keyof MedusaAddressFields) => ({
    name,
    value: fields[name],
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
    ) => setFields({ ...fields, [name]: event.target.value }),
  })

  const manual = (
    <div className="grid grid-cols-2 gap-3">
      <Input
        {...input("first_name")}
        label="First name"
        required
        autoComplete="given-name"
        data-testid={prefix + "first-name-input"}
      />
      <Input
        {...input("last_name")}
        label="Last name"
        required
        autoComplete="family-name"
        data-testid={prefix + "last-name-input"}
      />
      <div className="col-span-2">
        <Input
          {...input("address_1")}
          label="Address"
          required
          autoComplete="address-line1"
          data-testid={prefix + "address-1-input"}
        />
      </div>
      <div className="col-span-2">
        <Input
          {...input("address_2")}
          label="Apartment, suite, etc."
          autoComplete="address-line2"
          data-testid={prefix + "address-2-input"}
        />
      </div>
      <Input
        {...input("city")}
        label="City"
        required
        autoComplete="address-level2"
        data-testid={prefix + "city-input"}
      />
      <Input
        {...input("postal_code")}
        label="Postal code"
        required
        autoComplete="postal-code"
        data-testid={prefix + "postal-code-input"}
      />
      <Input
        {...input("province")}
        label="Province / State"
        autoComplete="address-level1"
        data-testid={billing ? "billing-province-input" : "state-input"}
      />
      <NativeSelect
        {...input("country_code")}
        label="Country"
        required
        autoComplete="country"
        data-testid={billing ? "billing-country-code-select" : "country-select"}
      >
        {country && !region && (
          <option value={country}>{country.toUpperCase()}</option>
        )}
        {countries.map(({ iso_2, display_name }) => (
          <option key={iso_2} value={iso_2}>
            {display_name}
          </option>
        ))}
      </NativeSelect>
    </div>
  )

  return (
    <div className="grid grid-cols-1 gap-3">
      {region ? (
        <StripeAddressField
          mode={billing ? "billing" : "shipping"}
          region={{ countries, currency_code: region.currency_code }}
          fields={fields}
          onChange={setFields}
          fallback={manual}
        />
      ) : (
        manual
      )}
      <div className="grid gap-3 xsmall:grid-cols-2">
        <Input
          label="Company"
          name="company"
          autoComplete="organization"
          value={company}
          onChange={(event) => setCompany(event.target.value)}
          data-testid={prefix + "company-input"}
        />
        <Input
          label="Phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          required={billing}
          value={number}
          onChange={(event) => setNumber(event.target.value)}
          data-testid={prefix + "phone-input"}
        />
      </div>
    </div>
  )
}
