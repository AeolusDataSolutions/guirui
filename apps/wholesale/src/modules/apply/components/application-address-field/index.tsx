"use client"

import { stripeForRegion } from "@/lib/stripe"
import {
  applicationAddressDefaults,
  mapStripeAddressToApplication,
  type ApplicationAddressFields,
} from "@/lib/util/application-address"
import { applicationCountries } from "@/lib/util/application-input"
import { DeferredStripeWrapper } from "@/modules/checkout/components/payment-wrapper/stripe-wrapper"
import { AddressElement } from "@stripe/react-stripe-js"
import { useTranslations } from "next-intl"
import { type ReactNode, useEffect, useRef, useState } from "react"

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

export default function ApplicationAddressField({
  fields,
  onChange,
  fallback,
}: Props) {
  const t = useTranslations("Application")
  const [manual, setManual] = useState(false)
  // Keep saved addresses outside the supported search countries editable.
  if (manual || !applicationCountries.some((code) => code === fields.country)) {
    return <>{fallback}</>
  }
  const stripePromise = stripeForRegion(null, fields.country)
  if (!stripePromise) return <>{fallback}</>

  return (
    <div
      className="min-w-0 sm:col-span-2"
      data-testid="application-stripe-address"
    >
      {/* Stripe accounts cannot change on a mounted Elements provider. */}
      <ApplicationAddressSearch
        key={fields.country}
        fields={fields}
        onChange={onChange}
        stripePromise={stripePromise}
        setManual={setManual}
      />
      <button
        type="button"
        className="mt-2 min-h-11 text-sm underline underline-offset-4 hover:text-matcha"
        onClick={() => setManual(true)}
      >
        {t("manualAddress")}
      </button>
      {HIDDEN_KEYS.map((key) => (
        <input key={key} type="hidden" name={key} value={fields[key]} />
      ))}
    </div>
  )
}

function ApplicationAddressSearch({
  fields,
  onChange,
  stripePromise,
  setManual,
}: Omit<Props, "fallback"> & {
  stripePromise: NonNullable<ReturnType<typeof stripeForRegion>>
  setManual: (manual: boolean) => void
}) {
  const [ready, setReady] = useState(false)
  const interacted = useRef(false)
  // Seed once per country. Reapplying defaults on each keystroke resets search.
  const [options] = useState(() => ({
    mode: "shipping" as const,
    allowedCountries: applicationCountries.map((code) => code.toUpperCase()),
    autocomplete: { mode: "automatic" as const },
    display: { name: "organization" as const },
    fields: { phone: "never" as const },
    defaultValues: applicationAddressDefaults(fields),
  }))
  const [stripe] = useState(() => stripePromise.catch(() => null))

  useEffect(() => {
    if (ready) return
    // Blocked Stripe.js or iframe requests may never emit a load error.
    let active = true
    const timeout = window.setTimeout(() => setManual(true), 10000)
    stripe.then((instance) => {
      if (active && !instance) setManual(true)
    })
    return () => {
      active = false
      window.clearTimeout(timeout)
    }
  }, [ready, setManual, stripe])

  // Reuse checkout's shared Elements group to enable address suggestions.
  return (
    <DeferredStripeWrapper
      stripePromise={stripe}
      currencyCode={fields.country === "ca" ? "cad" : "usd"}
    >
      <AddressElement
        options={options}
        onReady={() => setReady(true)}
        onFocus={() => {
          interacted.current = true
        }}
        onChange={(event) => {
          // Stripe may normalize incomplete saved addresses while mounting.
          // Keep original fields intact until the user edits the form.
          if (!interacted.current) return
          const next = mapStripeAddressToApplication(event.value)
          onChange({ ...next, country: next.country || fields.country })
        }}
        onLoadError={() => setManual(true)}
      />
    </DeferredStripeWrapper>
  )
}
