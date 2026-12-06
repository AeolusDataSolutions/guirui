"use client"

import { stripeForRegion } from "@/lib/stripe"
import {
  allowedCountriesForRegion,
  mapStripeAddressToMedusa,
  toStripeAddressDefaults,
  type MedusaAddressFields,
} from "@/lib/util/stripe-address"
import { stripeAppearance, SharedStripeElementsContext } from "@/modules/checkout/components/payment-wrapper/stripe-wrapper"
import type { B2BCart } from "@/types"
import { AddressElement, Elements } from "@stripe/react-stripe-js"
import React, { useContext, useMemo, useState } from "react"

type StripeAddressFieldProps = {
  mode: "shipping" | "billing"
  prefix: "shipping_address" | "billing_address"
  cart: B2BCart | null
  fields: MedusaAddressFields
  resetKey?: number
  onChange: (next: MedusaAddressFields) => void
  fallback: React.ReactNode
}

const ELEMENTS_OPTIONS = { appearance: stripeAppearance }

const HIDDEN_KEYS: readonly (keyof MedusaAddressFields)[] = [
  "first_name",
  "last_name",
  "address_1",
  "address_2",
  "city",
  "province",
  "postal_code",
  "country_code",
]

export default function StripeAddressField({
  mode,
  prefix,
  cart,
  fields,
  resetKey = 0,
  onChange,
  fallback,
}: StripeAddressFieldProps) {
  const [loadFailed, setLoadFailed] = useState(false)
  const inSharedElements = useContext(SharedStripeElementsContext)

  const allowedKey = allowedCountriesForRegion(cart?.region).join(",")
  const allowedCountries = useMemo(
    () => allowedKey.split(",").filter(Boolean),
    [allowedKey]
  )
  const regionCountry = cart?.region?.countries?.[0]?.iso_2
  const stripePromise = useMemo(
    () => stripeForRegion(cart?.currency_code, regionCountry),
    [cart?.currency_code, regionCountry]
  )
  const addressOptions = useMemo(
    () => ({
      mode,
      allowedCountries,
      autocomplete: { mode: "automatic" as const },
      display: { name: "split" as const },
      fields: { phone: "never" as const },
      defaultValues: toStripeAddressDefaults(fields, allowedCountries),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, allowedKey, resetKey]
  )

  if (!stripePromise || loadFailed) {
    return <>{fallback}</>
  }

  const addressElement = (
    <AddressElement
      key={`${mode}-${allowedKey}-${resetKey}`}
      options={addressOptions}
      onChange={(event) => {
        onChange(mapStripeAddressToMedusa(event.value))
      }}
      onLoadError={() => setLoadFailed(true)}
    />
  )

  return (
    <div data-testid={`${mode}-stripe-address`}>
      {inSharedElements ? (
        addressElement
      ) : (
        <Elements
          key={`${mode}-${allowedKey}-${resetKey}`}
          stripe={stripePromise}
          options={ELEMENTS_OPTIONS}
        >
          {addressElement}
        </Elements>
      )}
      {HIDDEN_KEYS.map((key) => (
        <input
          key={key}
          type="hidden"
          name={`${prefix}.${key}`}
          value={fields[key]}
        />
      ))}
    </div>
  )
}
