"use client"

import { changeSubscriptionAddress } from "@lib/data/subscriptions"
import type { MedusaAddressFields } from "@lib/util/stripe-address"
import type { SubscriptionAddress } from "@lib/util/subscription-types"
import { HttpTypes } from "@medusajs/types"
import CountrySelect from "@modules/checkout/components/country-select"
import StripeAddressField from "@modules/checkout/components/stripe-address-field"
import Input from "@modules/common/components/input"
import { useState } from "react"
import ActionForm from "./action-form"

type ChangeAddressFormProps = {
  subscriptionId: string
  current: SubscriptionAddress | null
  saved: HttpTypes.StoreCustomerAddress[]
  region: HttpTypes.StoreRegion
}

type FormValues = {
  first_name: string
  last_name: string
  company: string
  address_1: string
  address_2: string
  postal_code: string
  city: string
  province: string
  country_code: string
  phone: string
}

function fromCurrent(address: SubscriptionAddress | null): FormValues {
  return {
    first_name: address?.first_name ?? "",
    last_name: address?.last_name ?? "",
    company: address?.company ?? "",
    address_1: address?.address_1 ?? "",
    address_2: address?.address_2 ?? "",
    postal_code: address?.postal_code ?? "",
    city: address?.city ?? "",
    province: address?.province ?? "",
    country_code: address?.country_code ?? "",
    phone: address?.phone ?? "",
  }
}

function fromSaved(address: HttpTypes.StoreCustomerAddress): FormValues {
  return {
    first_name: address.first_name ?? "",
    last_name: address.last_name ?? "",
    company: address.company ?? "",
    address_1: address.address_1 ?? "",
    address_2: address.address_2 ?? "",
    postal_code: address.postal_code ?? "",
    city: address.city ?? "",
    province: address.province ?? "",
    country_code: address.country_code ?? "",
    phone: address.phone ?? "",
  }
}

export default function ChangeAddressForm({
  subscriptionId,
  current,
  saved,
  region,
}: ChangeAddressFormProps) {
  const [values, setValues] = useState<FormValues>(() => fromCurrent(current))
  const [resetKey, setResetKey] = useState(0)

  const update =
    (key: keyof FormValues) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const next = event.target.value
      setValues((previous) => ({ ...previous, [key]: next }))
    }

  const handleStripeAddressChange = (next: MedusaAddressFields) => {
    setValues((previous) => ({
      ...previous,
      ...next,
    }))
  }

  const fillFromSaved = (id: string) => {
    const match = saved.find((address) => address.id === id)
    if (match) {
      setValues(fromSaved(match))
      setResetKey((k) => k + 1)
    }
  }

  const stripeFields: MedusaAddressFields = {
    first_name: values.first_name,
    last_name: values.last_name,
    address_1: values.address_1,
    address_2: values.address_2,
    city: values.city,
    province: values.province,
    postal_code: values.postal_code,
    country_code: values.country_code,
  }

  return (
    <ActionForm
      action={changeSubscriptionAddress}
      subscriptionId={subscriptionId}
      label="Save address"
      pendingLabel="Saving…"
      variant="matcha"
      data-testid="change-address-submit"
    >
      {saved.length > 0 && (
        <label className="label-eyebrow flex flex-col gap-1.5">
          Use a saved address
          <select
            className="storefront-field px-3 text-base"
            defaultValue=""
            onChange={(event) => fillFromSaved(event.target.value)}
            data-testid="saved-address-select"
          >
            <option value="">Choose an address</option>
            {saved.map((address) => (
              <option key={address.id} value={address.id}>
                {[address.first_name, address.last_name, address.address_1]
                  .filter(Boolean)
                  .join(" ")}
                {address.city ? `, ${address.city}` : ""}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="grid grid-cols-1 gap-y-2">
        <StripeAddressField
          mode="shipping"
          region={region}
          fields={stripeFields}
          resetKey={resetKey}
          onChange={handleStripeAddressChange}
          fallback={
            <>
              <div className="grid grid-cols-2 gap-x-2">
                <Input
                  label="First name"
                  name="first_name"
                  required
                  autoComplete="given-name"
                  value={values.first_name}
                  onChange={update("first_name")}
                />
                <Input
                  label="Last name"
                  name="last_name"
                  required
                  autoComplete="family-name"
                  value={values.last_name}
                  onChange={update("last_name")}
                />
              </div>
              <Input
                label="Address"
                name="address_1"
                required
                autoComplete="address-line1"
                value={values.address_1}
                onChange={update("address_1")}
              />
              <Input
                label="Apartment, suite, etc."
                name="address_2"
                autoComplete="address-line2"
                value={values.address_2}
                onChange={update("address_2")}
              />
              <div className="grid grid-cols-[144px_1fr] gap-x-2">
                <Input
                  label="Postal code"
                  name="postal_code"
                  required
                  autoComplete="postal-code"
                  value={values.postal_code}
                  onChange={update("postal_code")}
                />
                <Input
                  label="City"
                  name="city"
                  required
                  autoComplete="address-level2"
                  value={values.city}
                  onChange={update("city")}
                />
              </div>
              <Input
                label="Province / State"
                name="province"
                autoComplete="address-level1"
                value={values.province}
                onChange={update("province")}
              />
              <CountrySelect
                name="country_code"
                region={region}
                required
                autoComplete="country"
                value={values.country_code}
                onChange={update("country_code")}
              />
            </>
          }
        />
        <Input
          label="Company"
          name="company"
          autoComplete="organization"
          value={values.company}
          onChange={update("company")}
        />
        <Input
          label="Phone"
          name="phone"
          autoComplete="tel"
          value={values.phone}
          onChange={update("phone")}
        />
      </div>
    </ActionForm>
  )
}
