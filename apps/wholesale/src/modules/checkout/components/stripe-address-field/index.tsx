"use client"

import { stripeForRegion } from "@/lib/stripe"
import {
  allowedCountriesForRegion,
  mapStripeAddressToMedusa,
  toStripeAddressDefaults,
  type MedusaAddressFields,
} from "@/lib/util/stripe-address"
import {
  stripeAppearance,
  SharedStripeElementsContext,
} from "@/modules/checkout/components/payment-wrapper/stripe-wrapper"
import type { B2BCart } from "@/types"
import type { HttpTypes } from "@medusajs/types"
import {
  AddressElement,
  Elements,
  PaymentElement,
} from "@stripe/react-stripe-js"
import type { StripeElementsOptions } from "@stripe/stripe-js"
import React, { useContext, useEffect, useMemo, useState } from "react"

type StripeAddressFieldProps = {
  mode: "shipping" | "billing"
  prefix?: "shipping_address" | "billing_address" | ""
  cart?: B2BCart | null
  region?: HttpTypes.StoreRegion | null
  currencyCode?: string | null
  allowedCountries?: string[]
  fields: MedusaAddressFields
  resetKey?: number
  onChange: (next: MedusaAddressFields) => void
  fallback: React.ReactNode
}

// Stripe only offers address suggestions when a Payment Element shares the
// Elements group. When rendered outside checkout, this inert one is hidden and
// never confirmed; setup mode requires no amount.
const HIDDEN_PAYMENT_ELEMENT_OPTIONS = { layout: "accordion" as const }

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
  prefix = "",
  cart = null,
  region = null,
  currencyCode = null,
  allowedCountries: allowedCountriesProp,
  fields,
  resetKey = 0,
  onChange,
  fallback,
}: StripeAddressFieldProps) {
  const [loadFailed, setLoadFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const inSharedElements = useContext(SharedStripeElementsContext)

  const resolvedRegion = region ?? cart?.region ?? null
  const resolvedCurrency = (
    currencyCode ??
    cart?.currency_code ??
    resolvedRegion?.currency_code ??
    "usd"
  ).toLowerCase()

  const allowedKey = (
    allowedCountriesProp && allowedCountriesProp.length > 0
      ? allowedCountriesProp.map((c) => c.toUpperCase())
      : allowedCountriesForRegion(resolvedRegion)
  ).join(",")
  const allowedCountries = useMemo(
    () => allowedKey.split(",").filter(Boolean),
    [allowedKey]
  )
  const regionCountry =
    resolvedRegion?.countries?.[0]?.iso_2 ??
    fields.country_code ??
    allowedCountries[0]?.toLowerCase()
  const stripePromise = useMemo(
    () =>
      stripeForRegion(resolvedCurrency, regionCountry)?.catch(() => null),
    [resolvedCurrency, regionCountry]
  )
  // Account forms (no prefix) have no other way out of a blank address field.
  useEffect(() => {
    if (prefix || !stripePromise || ready || loadFailed) return

    // A blocked script or iframe may leave Elements blank without a load event.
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
  const standaloneElementsOptions = useMemo<StripeElementsOptions>(
    () => ({
      mode: "setup",
      currency: resolvedCurrency === "cad" ? "cad" : "usd",
      appearance: stripeAppearance,
    }),
    [resolvedCurrency]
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
          options={standaloneElementsOptions}
        >
          {addressElement}
          <div
            aria-hidden="true"
            ref={(el) => {
              if (el) el.inert = true
            }}
            className="pointer-events-none fixed -left-[9999px] top-0 h-px w-px overflow-hidden opacity-0"
          >
            <PaymentElement
              options={HIDDEN_PAYMENT_ELEMENT_OPTIONS}
              onLoadError={() => {}}
            />
          </div>
        </Elements>
      )}
      {!prefix && (
        <button
          type="button"
          className="mt-2 min-h-11 text-sm underline underline-offset-4 hover:text-matcha"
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
