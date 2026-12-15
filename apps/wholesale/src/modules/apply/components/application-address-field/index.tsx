"use client"

import { stripeForRegion } from "@/lib/stripe"
import {
  applicationAddressDefaults,
  mapStripeAddressToApplication,
  type ApplicationAddressFields,
} from "@/lib/util/application-address"
import { stripeAppearance } from "@/modules/checkout/components/payment-wrapper/stripe-wrapper"
import { AddressElement, Elements, PaymentElement } from "@stripe/react-stripe-js"
import type { StripeElementsOptions } from "@stripe/stripe-js"
import { type ReactNode, useMemo, useState } from "react"

type Props = {
  fields: ApplicationAddressFields
  onChange: (next: ApplicationAddressFields) => void
  fallback: ReactNode
  /** Shown under the Stripe element, which has no slot for our own errors. */
  footer?: ReactNode
}

// Stripe only offers address suggestions when a Payment Element shares the
// Elements group, as on retail checkout. Nothing is charged: this inert one is
// hidden and never confirmed. Setup mode needs no amount.
const HIDDEN_PAYMENT_ELEMENT_OPTIONS = { layout: "accordion" as const }

const elementsOptions = (country: string): StripeElementsOptions => ({
  mode: "setup",
  currency: country.toLowerCase() === "ca" ? "cad" : "usd",
  appearance: {
    ...stripeAppearance,
    rules: {
      ...stripeAppearance?.rules,
      // Match the form's own labels.
      ".Label": { fontSize: "14px", fontWeight: "500", color: "#34352A" },
    },
  },
})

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
  footer,
}: Props) {
  const [loadFailed, setLoadFailed] = useState(false)
  // Stripe's Elements cannot switch accounts after mount, so the account and
  // Elements options are fixed at first render. The element's own country
  // dropdown still switches US/CA suggestions.
  const stripePromise = useMemo(
    () => stripeForRegion(null, fields.country),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )
  const elementOptions = useMemo(
    () => elementsOptions(fields.country),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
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
      <Elements stripe={stripePromise} options={elementOptions}>
        <AddressElement
          options={options}
          onChange={(event) => {
            const next = mapStripeAddressToApplication(event.value)
            onChange({ ...next, country: next.country || fields.country })
          }}
          onLoadError={() => setLoadFailed(true)}
        />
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
      {HIDDEN_KEYS.map((key) => (
        <input key={key} type="hidden" name={key} value={fields[key]} />
      ))}
      {footer}
    </div>
  )
}
