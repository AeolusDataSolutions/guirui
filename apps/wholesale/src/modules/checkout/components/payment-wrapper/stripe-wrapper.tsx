"use client"

import type { HttpTypes } from "@medusajs/types"
import { Elements, PaymentElement } from "@stripe/react-stripe-js"
import type { Stripe, StripeElementsOptions } from "@stripe/stripe-js"
import { createContext, useMemo } from "react"

type StripeWrapperProps = {
  paymentSession: HttpTypes.StorePaymentSession
  stripeKey?: string
  stripePromise: Promise<Stripe | null> | null
  children: React.ReactNode
}

export const StripeContext = createContext(false)
export const SharedStripeElementsContext = createContext(false)

const DEFERRED_PAYMENT_ELEMENT_OPTIONS = { layout: "accordion" as const }

export const stripeAppearance: StripeElementsOptions["appearance"] = {
  theme: "flat",
  variables: {
    colorPrimary: "#34352A",
    colorBackground: "#F8F1EC",
    colorText: "#34352A",
    colorTextSecondary: "#5B5C53",
    colorDanger: "#b42318",
    fontFamily: '"Montserrat Variable", system-ui, sans-serif',
    borderRadius: "0px",
    spacingUnit: "4px",
  },
  rules: {
    ".Input": { border: "1px solid #5B5C53", minHeight: "45px" },
    ".Input:focus": { border: "1px solid #34352A", boxShadow: "0 0 0 1px #34352A" },
    ".AccordionItem": { border: "1px solid #CCC4BF" },
  },
}

export default function StripeWrapper({
  paymentSession,
  stripeKey,
  stripePromise,
  children,
}: StripeWrapperProps) {
  const rawSecret = paymentSession.data?.client_secret
  const clientSecret = typeof rawSecret === "string" ? rawSecret : ""
  const options = useMemo<StripeElementsOptions>(
    () => ({ clientSecret, appearance: stripeAppearance }),
    [clientSecret]
  )

  if (!stripeKey) {
    throw new Error(
      "Stripe key is missing. Set NEXT_PUBLIC_STRIPE_KEY environment variable."
    )
  }

  if (!stripePromise) {
    throw new Error("Stripe promise is missing. Check the Stripe key.")
  }

  if (!clientSecret) {
    throw new Error(
      "Stripe client secret is missing. Cannot initialize Stripe."
    )
  }

  return (
    <SharedStripeElementsContext.Provider value={true}>
      <StripeContext.Provider value={true}>
        {/* Elements requires a remount when the payment session changes. */}
        <Elements
          key={clientSecret}
          options={options}
          stripe={stripePromise}
        >
          {children}
        </Elements>
      </StripeContext.Provider>
    </SharedStripeElementsContext.Provider>
  )
}

export function DeferredStripeWrapper({
  stripePromise,
  currencyCode,
  children,
}: {
  stripePromise: Promise<Stripe | null>
  currencyCode?: string | null
  children: React.ReactNode
}) {
  const currency = (currencyCode || "usd").trim().toLowerCase()
  const options = useMemo<StripeElementsOptions>(
    () => ({
      mode: "payment",
      amount: 100,
      currency,
      appearance: stripeAppearance,
    }),
    [currency]
  )

  return (
    <SharedStripeElementsContext.Provider value={true}>
      <StripeContext.Provider value={false}>
        <Elements
          key={`deferred-${currency}`}
          options={options}
          stripe={stripePromise}
        >
          {children}
          <div
            aria-hidden="true"
            ref={(el) => {
              if (el) {
                el.inert = true
              }
            }}
            className="fixed -left-[9999px] top-0 h-px w-px overflow-hidden opacity-0 pointer-events-none"
          >
            <PaymentElement
              options={DEFERRED_PAYMENT_ELEMENT_OPTIONS}
              onLoadError={() => {}}
            />
          </div>
        </Elements>
      </StripeContext.Provider>
    </SharedStripeElementsContext.Provider>
  )
}
