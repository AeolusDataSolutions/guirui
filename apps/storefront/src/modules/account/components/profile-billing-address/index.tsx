"use client"

import React, { useActionState, useEffect, useMemo, useState } from "react"

import Input from "@modules/common/components/input"
import NativeSelect from "@modules/common/components/native-select"
import StripeAddressField from "@modules/checkout/components/stripe-address-field"

import { addCustomerAddress, updateCustomerAddress } from "@lib/data/customer"
import type { MedusaAddressFields } from "@lib/util/stripe-address"
import { HttpTypes } from "@medusajs/types"
import AccountInfo from "../account-info"

type MyInformationProps = {
  customer: HttpTypes.StoreCustomer
  regions: HttpTypes.StoreRegion[]
}

const ProfileBillingAddress: React.FC<MyInformationProps> = ({
  customer,
  regions,
}) => {
  const regionOptions = useMemo(() => {
    return (
      regions
        ?.map((region) => {
          return region.countries?.map((country) => ({
            value: country.iso_2,
            label: country.display_name,
          }))
        })
        .flat() || []
    )
  }, [regions])

  const allowedCountries = useMemo(() => {
    const codes = regionOptions
      .map((opt) => opt?.value?.toUpperCase())
      .filter((code): code is string => Boolean(code))
    return codes.length > 0 ? Array.from(new Set(codes)) : ["US", "CA"]
  }, [regionOptions])

  const [successState, setSuccessState] = React.useState(false)

  const billingAddress = customer.addresses?.find(
    (addr) => addr.is_default_billing
  )

  const [addressFields, setAddressFields] = useState<MedusaAddressFields>(
    () => ({
      first_name: billingAddress?.first_name ?? customer.first_name ?? "",
      last_name: billingAddress?.last_name ?? customer.last_name ?? "",
      address_1: billingAddress?.address_1 ?? "",
      address_2: billingAddress?.address_2 ?? "",
      city: billingAddress?.city ?? "",
      province: billingAddress?.province ?? "",
      postal_code: billingAddress?.postal_code ?? "",
      country_code:
        billingAddress?.country_code ??
        allowedCountries[0]?.toLowerCase() ??
        "us",
    })
  )

  const initialState: Record<string, unknown> = {
    isDefaultBilling: true,
    isDefaultShipping: false,
    error: false,
    success: false,
  }

  if (billingAddress) {
    initialState.addressId = billingAddress.id
  }

  const [state, formAction] = useActionState(
    billingAddress ? updateCustomerAddress : addCustomerAddress,
    initialState
  )

  const clearState = () => {
    setSuccessState(false)
  }

  useEffect(() => {
    setSuccessState(!!state.success)
  }, [state])

  const currentInfo = useMemo(() => {
    if (!billingAddress) {
      return "No billing address"
    }

    const country =
      regionOptions?.find(
        (country) => country?.value === billingAddress.country_code
      )?.label || billingAddress.country_code?.toUpperCase()

    return (
      <div
        className="flex flex-col font-sans text-sm leading-relaxed text-ink"
        data-testid="current-info"
      >
        <span className="font-medium">
          {billingAddress.first_name} {billingAddress.last_name}
        </span>
        {billingAddress.company && <span>{billingAddress.company}</span>}
        <span>
          {billingAddress.address_1}
          {billingAddress.address_2 ? `, ${billingAddress.address_2}` : ""}
        </span>
        <span>
          {billingAddress.postal_code}, {billingAddress.city}
        </span>
        <span>{country}</span>
      </div>
    )
  }, [billingAddress, regionOptions])

  return (
    <form action={formAction} onReset={() => clearState()} className="w-full">
      <input type="hidden" name="addressId" value={billingAddress?.id} />
      <AccountInfo
        label="Billing address"
        currentInfo={currentInfo}
        isSuccess={successState}
        isError={!!state.error}
        clearState={clearState}
        data-testid="account-billing-address-editor"
      >
        <div className="grid grid-cols-1 gap-y-2">
          <StripeAddressField
            mode="billing"
            allowedCountries={allowedCountries}
            currencyCode={
              addressFields.country_code.toLowerCase() === "ca" ? "cad" : "usd"
            }
            fields={addressFields}
            onChange={setAddressFields}
            fallback={
              <>
                <div className="grid grid-cols-2 gap-x-2">
                  <Input
                    label="First name"
                    name="first_name"
                    autoComplete="given-name"
                    defaultValue={billingAddress?.first_name || undefined}
                    required
                    data-testid="billing-first-name-input"
                  />
                  <Input
                    label="Last name"
                    name="last_name"
                    autoComplete="family-name"
                    defaultValue={billingAddress?.last_name || undefined}
                    required
                    data-testid="billing-last-name-input"
                  />
                </div>
                <Input
                  label="Address"
                  name="address_1"
                  autoComplete="address-line1"
                  defaultValue={billingAddress?.address_1 || undefined}
                  required
                  data-testid="billing-address-1-input"
                />
                <Input
                  label="Apartment, suite, etc."
                  name="address_2"
                  autoComplete="address-line2"
                  defaultValue={billingAddress?.address_2 || undefined}
                  data-testid="billing-address-2-input"
                />
                <div className="grid grid-cols-[144px_1fr] gap-x-2">
                  <Input
                    label="Postal code"
                    name="postal_code"
                    autoComplete="postal-code"
                    defaultValue={billingAddress?.postal_code || undefined}
                    required
                    data-testid="billing-postcal-code-input"
                  />
                  <Input
                    label="City"
                    name="city"
                    autoComplete="address-level2"
                    defaultValue={billingAddress?.city || undefined}
                    required
                    data-testid="billing-city-input"
                  />
                </div>
                <Input
                  label="Province"
                  name="province"
                  autoComplete="address-level1"
                  defaultValue={billingAddress?.province || undefined}
                  data-testid="billing-province-input"
                />
                <NativeSelect
                  name="country_code"
                  autoComplete="country"
                  defaultValue={billingAddress?.country_code || undefined}
                  required
                  data-testid="billing-country-code-select"
                >
                  <option value="">-</option>
                  {regionOptions.map((option, i) => {
                    return (
                      <option key={i} value={option?.value}>
                        {option?.label}
                      </option>
                    )
                  })}
                </NativeSelect>
              </>
            }
          />
          <Input
            label="Company"
            name="company"
            autoComplete="organization"
            defaultValue={billingAddress?.company || undefined}
            data-testid="billing-company-input"
          />
          <Input
            label="Phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            defaultValue={billingAddress?.phone ?? customer?.phone ?? ""}
            data-testid="billing-phone-input"
          />
        </div>
      </AccountInfo>
    </form>
  )
}

export default ProfileBillingAddress
