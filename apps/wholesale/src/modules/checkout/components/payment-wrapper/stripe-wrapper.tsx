"use client"

import type { HttpTypes } from "@medusajs/types"
import { Elements } from "@stripe/react-stripe-js"
import type { Stripe } from "@stripe/stripe-js"

type StripeWrapperProps = {
  paymentSession: HttpTypes.StorePaymentSession
  stripePromise: Promise<Stripe | null>
  children: React.ReactNode
}

export default function StripeWrapper({
  paymentSession,
  stripePromise,
  children,
}: StripeWrapperProps) {
  const clientSecret = paymentSession.data?.client_secret

  if (typeof clientSecret !== "string" || !clientSecret) {
    throw new Error(
      "Stripe client secret is missing. Cannot initialize Stripe."
    )
  }

  return (
    <Elements options={{ clientSecret }} stripe={stripePromise}>
      {children}
    </Elements>
  )
}
