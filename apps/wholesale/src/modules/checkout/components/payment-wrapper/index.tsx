"use client"

import { isStripeLike } from "@/lib/constants"
import type { B2BCart } from "@/types"
import { loadStripe } from "@stripe/stripe-js"
import StripeWrapper from "./stripe-wrapper"

type WrapperProps = {
  cart: B2BCart
  children: React.ReactNode
}

const stripeKey = process.env.NEXT_PUBLIC_STRIPE_KEY
const stripePromise = stripeKey ? loadStripe(stripeKey) : null

export default function Wrapper({ cart, children }: WrapperProps) {
  const paymentSession = cart.payment_collection?.payment_sessions?.find(
    (session) =>
      session.status === "pending" && isStripeLike(session.provider_id)
  )

  if (!paymentSession) {
    return children
  }

  return (
    <StripeWrapper
      paymentSession={paymentSession}
      stripeKey={stripeKey}
      stripePromise={stripePromise}
    >
      {children}
    </StripeWrapper>
  )
}
