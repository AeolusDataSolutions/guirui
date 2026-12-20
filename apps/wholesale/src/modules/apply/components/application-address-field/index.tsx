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
import { useTranslations } from "next-intl"
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react"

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

// Native fields are usable before hydration and remain available if the
// optional address lookup cannot load. Keep one copy of each named field.
export default function ApplicationAddressField(props: Props) {
  const t = useTranslations("Application")
  const [search, setSearch] = useState(false)
  const [failed, setFailed] = useState(false)
  const available = Boolean(
    process.env.NEXT_PUBLIC_STRIPE_KEY || process.env.NEXT_PUBLIC_STRIPE_CA_KEY
  )
  const manual = useCallback((error: boolean) => {
    setSearch(false)
    setFailed(error)
    requestAnimationFrame(() => document.getElementById("application-name")?.focus())
  }, [])
  const handleFailure = useCallback(() => manual(true), [manual])

  return (
    <>
      {available && (
        <button
          type="button"
          className="min-h-11 justify-self-start text-sm underline underline-offset-4 hover:text-matcha sm:col-span-2"
          onClick={() => search ? manual(false) : setSearch(true)}
        >
          {search ? t("manualAddress") : t("searchAddress")}
        </button>
      )}
      {search ? (
        <ApplicationAddressSearch {...props} onFailure={handleFailure} />
      ) : (
        <>
          {failed && <p role="status" className="text-sm sm:col-span-2">{t("searchUnavailable")}</p>}
          {props.fallback}
        </>
      )}
    </>
  )
}

function ApplicationAddressSearch({
  fields,
  onChange,
  footer,
  onFailure,
}: Props & { onFailure: () => void }) {
  const interacted = useRef(false)
  const [ready, setReady] = useState(false)
  const [stripePromise] = useState(() =>
    stripeForRegion(null, fields.country)?.catch(() => null) ?? Promise.resolve(null)
  )
  const [elementOptions] = useState(() => elementsOptions(fields.country))
  const [options] = useState(() => ({
    mode: "shipping" as const,
    allowedCountries: ["US", "CA"],
    autocomplete: { mode: "automatic" as const },
    display: { name: "organization" as const },
    fields: { phone: "never" as const },
    defaultValues: applicationAddressDefaults(fields),
  }))

  useEffect(() => {
    if (ready) return
    let active = true
    const timer = window.setTimeout(onFailure, 10000)
    stripePromise.then((instance) => {
      if (active && !instance) onFailure()
    })
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [ready, stripePromise, onFailure])

  return (
    <div
      className="min-w-0 sm:col-span-2"
      data-testid="application-stripe-address"
    >
      <Elements stripe={stripePromise} options={elementOptions}>
        <AddressElement
          options={options}
          onReady={(element) => {
            setReady(true)
            element.focus()
          }}
          onFocus={() => { interacted.current = true }}
          onChange={(event) => {
            if (!interacted.current) return
            const next = mapStripeAddressToApplication(event.value)
            onChange({ ...next, country: next.country || fields.country })
          }}
          onLoadError={onFailure}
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
