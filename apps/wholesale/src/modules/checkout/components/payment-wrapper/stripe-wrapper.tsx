"use client"

import type { HttpTypes } from "@medusajs/types"
import { Elements } from "@stripe/react-stripe-js"
import type { Stripe, StripeElementsOptions } from "@stripe/stripe-js"
import { createContext } from "react"

type StripeWrapperProps = {
  paymentSession: HttpTypes.StorePaymentSession
  stripeKey?: string
  stripePromise: Promise<Stripe | null> | null
  children: React.ReactNode
}

export const StripeContext = createContext(false)

const appearance: StripeElementsOptions["appearance"] = {
  theme: "flat",
  variables: {
    colorPrimary: "#111111",
    colorBackground: "#fbf9f4",
    colorText: "#111111",
    colorTextSecondary: "#3a3a36",
    colorDanger: "#b42318",
    fontFamily:
      "\"Inter Variable\", Inter, -apple-system, BlinkMacSystemFont, sans-serif",
    borderRadius: "0px",
    spacingUnit: "4px",
  },
  rules: {
    ".Input": { border: "1px solid rgba(17, 17, 17, 0.4)" },
    ".Input:focus": { border: "1px solid #111111", boxShadow: "none" },
    ".AccordionItem": { border: "1px solid rgba(17, 17, 17, 0.16)" },
  },
}

export default function StripeWrapper({
  paymentSession,
  stripeKey,
  stripePromise,
  children,
}: StripeWrapperProps) {
  if (!stripeKey) {
    throw new Error(
      "Stripe key is missing. Set NEXT_PUBLIC_STRIPE_KEY environment variable."
    )
  }

  if (!stripePromise) {
    throw new Error("Stripe promise is missing. Check the Stripe key.")
  }

  const clientSecret = paymentSession.data?.client_secret

  if (typeof clientSecret !== "string" || !clientSecret) {
    throw new Error(
      "Stripe client secret is missing. Cannot initialize Stripe."
    )
  }

  return (
    <StripeContext.Provider value={true}>
      {/* Elements requires a remount when the payment session changes. */}
      <Elements
        key={clientSecret}
        options={{ clientSecret, appearance }}
        stripe={stripePromise}
      >
        {children}
      </Elements>
    </StripeContext.Provider>
  )
}
