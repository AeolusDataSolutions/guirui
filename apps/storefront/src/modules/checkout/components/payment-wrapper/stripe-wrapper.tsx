"use client"

import { STRIPE_APPEARANCE } from "@lib/stripe"
import { Stripe, StripeElementsOptions } from "@stripe/stripe-js"
import { Elements, PaymentElement } from "@stripe/react-stripe-js"
import { HttpTypes } from "@medusajs/types"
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

const StripeWrapper: React.FC<StripeWrapperProps> = ({
  paymentSession,
  stripeKey,
  stripePromise,
  children,
}) => {
  const clientSecret = paymentSession!.data?.client_secret as string | undefined
  const options = useMemo<StripeElementsOptions>(
    () => ({
      clientSecret,
      appearance: STRIPE_APPEARANCE,
    }),
    [clientSecret]
  )

  if (!stripeKey) {
    throw new Error(
      "Stripe key is missing. Set NEXT_PUBLIC_STRIPE_KEY environment variable."
    )
  }

  if (!stripePromise) {
    throw new Error(
      "Stripe promise is missing. Make sure you have provided a valid Stripe key."
    )
  }

  if (!paymentSession?.data?.client_secret) {
    throw new Error(
      "Stripe client secret is missing. Cannot initialize Stripe."
    )
  }

  return (
    <SharedStripeElementsContext.Provider value={true}>
      <StripeContext.Provider value={true}>
        {/* Elements cannot change its client secret after mounting, so a new
            payment session (a different secret) remounts it. */}
        <Elements
          key={options.clientSecret}
          options={options}
          stripe={stripePromise}
        >
          {children}
        </Elements>
      </StripeContext.Provider>
    </SharedStripeElementsContext.Provider>
  )
}

export const DeferredStripeWrapper: React.FC<{
  stripePromise: Promise<Stripe | null>
  currencyCode?: string | null
  children: React.ReactNode
}> = ({ stripePromise, currencyCode, children }) => {
  const currency = (currencyCode || "usd").trim().toLowerCase()
  const options = useMemo<StripeElementsOptions>(
    () => ({
      mode: "payment",
      amount: 100,
      currency,
      appearance: STRIPE_APPEARANCE,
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

export default StripeWrapper
