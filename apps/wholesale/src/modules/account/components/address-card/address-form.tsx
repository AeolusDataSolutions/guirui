"use client"

import { addCustomerAddress, updateCustomerAddress } from "@/lib/data/customer"
import {
  isAddressFieldsComplete,
  type MedusaAddressFields,
} from "@/lib/util/stripe-address"
import StripeAddressField from "@/modules/checkout/components/stripe-address-field"
import { SubmitButton } from "@/modules/checkout/components/submit-button"
import Button from "@/modules/common/components/button"
import Input from "@/modules/common/components/input"
import Modal from "@/modules/common/components/modal"
import NativeSelect from "@/modules/common/components/native-select"
import type { HttpTypes } from "@medusajs/types"
import { useActionState, useState } from "react"

type AddressResult = { success: boolean; error: string | null }

type AddressFormProps = {
  region: HttpTypes.StoreRegion
  close: () => void
  /** The saved address being edited. Omit to create one. */
  address?: HttpTypes.StoreCustomerAddress
  /** Prefills a new address; nothing is stored until Save. */
  suggestion?: HttpTypes.StoreCreateCustomerAddress | null
}

export default function AddressForm({
  region,
  close,
  address,
  suggestion,
}: AddressFormProps) {
  const initial = address ?? suggestion
  const countries = region.countries ?? []
  const country =
    initial?.country_code?.toLowerCase() || countries[0]?.iso_2 || "us"
  // Keep an existing address from another market intact when editing it.
  const inRegion = countries.some((item) => item.iso_2 === country)

  // Controlled state survives a failed save and a switch to manual entry.
  const [fields, setFields] = useState<MedusaAddressFields>({
    first_name: initial?.first_name ?? "",
    last_name: initial?.last_name ?? "",
    address_1: initial?.address_1 ?? "",
    address_2: initial?.address_2 ?? "",
    city: initial?.city ?? "",
    province: initial?.province ?? "",
    postal_code: initial?.postal_code ?? "",
    country_code: country,
  })
  const [company, setCompany] = useState(initial?.company ?? "")
  const [phone, setPhone] = useState(initial?.phone ?? "")

  const [result, formAction, pending] = useActionState(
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

      // React resets the form after an action, which can move a select off
      // the chosen value, so state is the source of what gets saved.
      Object.entries(fields).forEach(([key, value]) => data.set(key, value))

      const response: AddressResult = address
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
    ) => {
      const { value } = event.target
      setFields((current) => ({ ...current, [name]: value }))
    },
  })

  const manual = (
    <div className="grid grid-cols-2 gap-2">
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
        {...input("postal_code")}
        label="Postal code"
        required
        autoComplete="postal-code"
        data-testid="postal-code-input"
      />
      <Input
        {...input("city")}
        label="City"
        required
        autoComplete="address-level2"
        data-testid="city-input"
      />
      <div className="col-span-2">
        <Input
          {...input("province")}
          label="Province / State"
          autoComplete="address-level1"
          data-testid="state-input"
        />
      </div>
      <label className="col-span-2 flex min-w-0 flex-col gap-1.5">
        <span className="label-eyebrow">Country</span>
        <NativeSelect
          {...input("country_code")}
          placeholder="Country"
          required
          autoComplete="country"
          data-testid="country-select"
        >
          {!inRegion && (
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
    <form action={formAction}>
      <Modal.Body>
        <div className="flex flex-col gap-y-2">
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
        {result.error && (
          <div
            role="alert"
            className="py-2 text-small-regular text-ember"
            data-testid="address-error"
          >
            {result.error}
          </div>
        )}
      </Modal.Body>
      <Modal.Footer>
        <div className="mt-6 flex gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={close}
            disabled={pending}
            className="h-10"
            data-testid="cancel-button"
          >
            Cancel
          </Button>
          <SubmitButton data-testid="save-button">Save</SubmitButton>
        </div>
      </Modal.Footer>
    </form>
  )
}
