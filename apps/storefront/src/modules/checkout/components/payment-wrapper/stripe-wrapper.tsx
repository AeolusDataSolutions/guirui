"use client"

import { Stripe, StripeElementsOptions } from "@stripe/stripe-js"
import { Elements } from "@stripe/react-stripe-js"
import { HttpTypes } from "@medusajs/types"
import { createContext } from "react"

type StripeWrapperProps = {
  paymentSession: HttpTypes.StorePaymentSession
  stripeKey?: string
  stripePromise: Promise<Stripe | null> | null
  children: React.ReactNode
}

export const StripeContext = createContext(false)

const StripeWrapper: React.FC<StripeWrapperProps> = ({
  paymentSession,
  stripeKey,
  stripePromise,
  children,
}) => {
  const options: StripeElementsOptions = {
    clientSecret: paymentSession!.data?.client_secret as string | undefined,
    // Match the label system: paper fields, ink text, square corners.
    appearance: {
      theme: "flat",
      variables: {
        colorPrimary: "#3f5a17",
        colorBackground: "#fbf9f4",
        colorText: "#26211d",
        colorTextSecondary: "#4f4840",
        colorDanger: "#8a4b2a",
        fontFamily:
          '"Inter Variable", Inter, -apple-system, BlinkMacSystemFont, sans-serif',
        borderRadius: "0px",
        spacingUnit: "4px",
      },
      rules: {
        ".Input": { border: "1px solid #c7bfb0" },
        ".Input:focus": { border: "1px solid #26211d", boxShadow: "none" },
        ".AccordionItem": { border: "1px solid #ddd6c7" },
      },
    },
  }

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
  )
}

export default StripeWrapper
