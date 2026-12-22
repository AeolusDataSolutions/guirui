"use client"

import { STRIPE_APPEARANCE, stripeForRegion } from "@lib/stripe"
import {
  allowedCountriesForRegion,
  mapStripeAddressToMedusa,
  toStripeAddressDefaults,
  type MedusaAddressFields,
} from "@lib/util/stripe-address"
import type { HttpTypes } from "@medusajs/types"
import { AddressElement, Elements } from "@stripe/react-stripe-js"
import React, { useContext, useEffect, useMemo, useState } from "react"
import {
  HiddenPaymentElement,
  SharedStripeElementsContext,
} from "../payment-wrapper/stripe-wrapper"

type StripeAddressFieldProps = {
  mode: "shipping" | "billing"
  prefix?: "shipping_address" | "billing_address"
  cart?: HttpTypes.StoreCart | null
  region?: Pick<HttpTypes.StoreRegion, "countries" | "currency_code"> | null
  fields: MedusaAddressFields
  resetKey?: number
  onChange: (next: MedusaAddressFields) => void
  fallback: React.ReactNode
}

const ELEMENTS_OPTIONS = { appearance: STRIPE_APPEARANCE }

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
  region = cart?.region,
  fields,
  resetKey = 0,
  onChange,
  fallback,
}: StripeAddressFieldProps) {
  const [loadFailed, setLoadFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const inSharedElements = useContext(SharedStripeElementsContext)

  const allowedKey = allowedCountriesForRegion(region).join(",")
  const allowedCountries = useMemo(
    () => allowedKey.split(",").filter(Boolean),
    [allowedKey]
  )
  const regionCountry = region?.countries?.[0]?.iso_2
  const currency = cart?.currency_code ?? region?.currency_code
  const stripePromise = useMemo(
    () => stripeForRegion(currency, regionCountry),
    [currency, regionCountry]
  )
  useEffect(() => {
    if (prefix || !stripePromise || ready || loadFailed) return

    // A blocked script or iframe can leave Elements blank without a load event.
    let active = true
    const timeout = window.setTimeout(() => setLoadFailed(true), 10000)
    stripePromise.then((instance) => {
      if (active && !instance) setLoadFailed(true)
    })
    return () => {
      active = false
      window.clearTimeout(timeout)
    }
  }, [prefix, stripePromise, ready, loadFailed])

  // Account forms have no payment session. Setup mode enables automatic
  // suggestions without a cart, amount or PaymentIntent.
  const standaloneOptions = useMemo(
    () =>
      currency
        ? { ...ELEMENTS_OPTIONS, mode: "setup" as const, currency }
        : ELEMENTS_OPTIONS,
    [currency]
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
      onReady={() => setReady(true)}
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
          options={prefix ? ELEMENTS_OPTIONS : standaloneOptions}
        >
          {addressElement}
          {!prefix && currency && <HiddenPaymentElement />}
        </Elements>
      )}
      {!prefix && (
        <button
          type="button"
          className="mt-2 text-sm text-ink-soft underline underline-offset-4 hover:text-ink"
          onClick={() => setLoadFailed(true)}
        >
          Enter address manually
        </button>
      )}
      {HIDDEN_KEYS.map((key) => (
        <input
          key={key}
          type="hidden"
          name={prefix ? `${prefix}.${key}` : key}
          value={fields[key]}
        />
      ))}
    </div>
  )
}
