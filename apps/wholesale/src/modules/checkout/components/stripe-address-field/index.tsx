"use client"

import { stripeForRegion } from "@/lib/stripe"
import {
  allowedCountriesForRegion,
  mapStripeAddressToMedusa,
  toStripeAddressDefaults,
  type MedusaAddressFields,
} from "@/lib/util/stripe-address"
import { stripeAppearance } from "@/modules/checkout/components/payment-wrapper/stripe-wrapper"
import type { B2BCart } from "@/types"
import { AddressElement, Elements } from "@stripe/react-stripe-js"
import React, { useMemo, useState } from "react"

type StripeAddressFieldProps = {
  mode: "shipping" | "billing"
  prefix: "shipping_address" | "billing_address"
  cart: B2BCart | null
  fields: MedusaAddressFields
  resetKey?: number
  onChange: (next: MedusaAddressFields) => void
  fallback: React.ReactNode
}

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

  const allowedCountries = useMemo(
    () => allowedCountriesForRegion(cart?.region),
    [cart?.region]
  )
  const stripePromise = useMemo(
    () =>
      stripeForRegion(
        cart?.currency_code,
        fields.country_code || cart?.region?.countries?.[0]?.iso_2
      ),
    [cart?.currency_code, cart?.region?.countries, fields.country_code]
  )

  if (!stripePromise || loadFailed) {
    return <>{fallback}</>
  }

  const allowedKey = allowedCountries.join(",")
  const defaultValues = toStripeAddressDefaults(fields, allowedCountries)

  return (
    <div data-testid={`${mode}-stripe-address`}>
      <Elements
        key={`${mode}-${allowedKey}-${resetKey}`}
        stripe={stripePromise}
        options={{ appearance: stripeAppearance }}
      >
        <AddressElement
          options={{
            mode,
            allowedCountries,
            autocomplete: { mode: "automatic" },
            display: { name: "split" },
            fields: { phone: "never" },
            defaultValues,
          }}
          onChange={(event) => {
            onChange(mapStripeAddressToMedusa(event.value))
          }}
          onLoadError={() => setLoadFailed(true)}
        />
      </Elements>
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
