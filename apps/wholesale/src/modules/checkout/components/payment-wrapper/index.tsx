"use client"

import { isCardPayment } from "@/lib/constants"
import type { B2BCart } from "@/types"
import { loadStripe } from "@stripe/stripe-js"
import { createContext } from "react"
import StripeWrapper from "./stripe-wrapper"

type WrapperProps = {
  cart: B2BCart
  children: React.ReactNode
}

export const StripeContext = createContext(false)

const stripeKey = process.env.NEXT_PUBLIC_STRIPE_KEY
const stripePromise = stripeKey ? loadStripe(stripeKey) : null

export default function Wrapper({ cart, children }: WrapperProps) {
  const paymentSession = cart.payment_collection?.payment_sessions?.find(
    (session) =>
      session.status === "pending" && isCardPayment(session.provider_id)
  )

  if (!paymentSession || !stripePromise) {
    return children
  }

  return (
    <StripeContext.Provider value={true}>
      <StripeWrapper
        paymentSession={paymentSession}
        stripePromise={stripePromise}
      >
        {children}
      </StripeWrapper>
    </StripeContext.Provider>
  )
}
