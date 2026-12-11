"use client"

import { stripeForRegion } from "@/lib/stripe"
import {
  applicationAddressDefaults,
  mapStripeAddressToApplication,
  type ApplicationAddressFields,
} from "@/lib/util/application-address"
import { AddressElement, Elements } from "@stripe/react-stripe-js"
import { type ReactNode, useMemo, useState } from "react"

type Props = {
  fields: ApplicationAddressFields
  onChange: (next: ApplicationAddressFields) => void
  fallback: ReactNode
}

const HIDDEN_KEYS = [
  "name",
  "address",
  "city",
  "state",
  "zip",
  "country",
] as const

/**
 * Stripe AddressElement (Google-powered autocomplete, same as retail checkout).
 * Falls back to the plain inputs when there is no publishable key or Stripe
 * fails to load. The element's organization field is the business name.
 */
export default function ApplicationAddressField({
  fields,
  onChange,
  fallback,
}: Props) {
  const [loadFailed, setLoadFailed] = useState(false)
  const stripePromise = useMemo(
    () => stripeForRegion(null, fields.country),
    [fields.country]
  )
  // Defaults are captured once per mount; later edits come from the element itself.
  const options = useMemo(
    () => ({
      mode: "shipping" as const,
      allowedCountries: ["US", "CA"],
      autocomplete: { mode: "automatic" as const },
      display: { name: "organization" as const },
      fields: { phone: "never" as const },
      defaultValues: applicationAddressDefaults(fields),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  if (!stripePromise || loadFailed) return <>{fallback}</>

  return (
    <div
      className="min-w-0 sm:col-span-2"
      data-testid="application-stripe-address"
    >
      <Elements stripe={stripePromise}>
        <AddressElement
          options={options}
          onChange={(event) => {
            const next = mapStripeAddressToApplication(event.value)
            onChange({ ...next, country: next.country || fields.country })
          }}
          onLoadError={() => setLoadFailed(true)}
        />
      </Elements>
      {HIDDEN_KEYS.map((key) => (
        <input key={key} type="hidden" name={key} value={fields[key]} />
      ))}
    </div>
  )
}
