"use client"

import { addCustomerAddress, updateCustomerAddress } from "@/lib/data/customer"
import {
  isAddressFieldsComplete,
  type MedusaAddressFields,
} from "@/lib/util/stripe-address"
import type { HttpTypes } from "@medusajs/types"
import StripeAddressField from "@/modules/checkout/components/stripe-address-field"
import Input from "@/modules/common/components/input"
import NativeSelect from "@/modules/common/components/native-select"
import Modal from "@/modules/common/components/modal"
import Button from "@/modules/common/components/button"
import { useActionState, useState } from "react"

type AddressResult = { success: boolean; error: string | null }

type AddressFormProps = {
  address?: HttpTypes.StoreCustomerAddress
  region: HttpTypes.StoreRegion
  close: () => void
}

export default function AddressForm({
  address,
  region,
  close,
}: AddressFormProps) {
  const countries = region.countries ?? []
  const country =
    address?.country_code?.toLowerCase() || countries[0]?.iso_2 || ""
  // Keep an existing address from another market intact when editing it.
  const inRegion = countries.some((item) => item.iso_2 === country)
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
  const [phone, setPhone] = useState(address?.phone ?? "")
  const [result, action, pending] = useActionState(
    async (
      _previous: AddressResult,
      data: FormData
    ): Promise<AddressResult> => {
      if (!isAddressFieldsComplete(fields)) {
        return {
          success: false,
          error: "Please complete your name and address before saving.",
        }
      }

      const response = address
        ? await updateCustomerAddress({ addressId: address.id }, data)
        : await addCustomerAddress({}, data)
      if (response.success) close()
      return response
    },
    { success: false, error: null }
  )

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
        data-testid="first-name-input"
      />
      <Input
        {...input("last_name")}
        label="Last name"
        required
        autoComplete="family-name"
        data-testid="last-name-input"
      />
      <div className="col-span-2">
        <Input
          {...input("address_1")}
          label="Address"
          required
          autoComplete="address-line1"
          data-testid="address-1-input"
        />
      </div>
      <div className="col-span-2">
        <Input
          {...input("address_2")}
          label="Apartment, suite, etc."
          autoComplete="address-line2"
          data-testid="address-2-input"
        />
      </div>
      <Input
        {...input("city")}
        label="City"
        required
        autoComplete="address-level2"
        data-testid="city-input"
      />
      <Input
        {...input("postal_code")}
        label="Postal code"
        required
        autoComplete="postal-code"
        data-testid="postal-code-input"
      />
      <Input
        {...input("province")}
        label="Province / State"
        autoComplete="address-level1"
        data-testid="state-input"
      />
      <label className="flex min-w-0 flex-col gap-1.5">
        <span className="label-eyebrow">Country</span>
        <NativeSelect
          {...input("country_code")}
          placeholder="Country"
          required
          autoComplete="country"
          data-testid="country-select"
        >
          {country && !inRegion && (
            <option value={country}>{country.toUpperCase()}</option>
          )}
          {countries.map(({ iso_2, display_name }) => (
            <option key={iso_2} value={iso_2}>
              {display_name}
            </option>
          ))}
        </NativeSelect>
      </label>
    </div>
  )

  return (
    <form action={action} className="flex min-h-0 flex-col">
      <Modal.Body>
        <div className="grid grid-cols-1 gap-3">
          {inRegion ? (
            <StripeAddressField
              mode="shipping"
              region={region}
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
              data-testid="company-input"
            />
            <Input
              label="Phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              data-testid="phone-input"
            />
          </div>
        </div>
      </Modal.Body>
      {result.error && (
        <div
          role="alert"
          className="mt-2 max-h-16 shrink-0 overflow-y-auto text-sm text-ember"
          data-testid="address-error"
        >
          {result.error}
        </div>
      )}
      <Modal.Footer>
        <Button
          type="button"
          variant="secondary"
          onClick={close}
          disabled={pending}
          data-testid="cancel-button"
        >
          Cancel
        </Button>
        <Button type="submit" isLoading={pending} data-testid="save-button">
          {pending ? "Saving…" : "Save"}
        </Button>
      </Modal.Footer>
    </form>
  )
}
