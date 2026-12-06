"use client"

import { isStripeLike } from "@/lib/constants"
import type { B2BCart } from "@/types"
import { stripeForProvider, stripeForRegion } from "@/lib/stripe"
import StripeWrapper, { DeferredStripeWrapper } from "./stripe-wrapper"

type WrapperProps = {
  cart: B2BCart
  children: React.ReactNode
}

export default function Wrapper({ cart, children }: WrapperProps) {
  const paymentSession = cart.payment_collection?.payment_sessions?.find(
    (session) =>
      session.status === "pending" && isStripeLike(session.provider_id)
  )

  if (!paymentSession) {
    const deferredPromise = stripeForRegion(
      cart.currency_code,
      cart.region?.countries?.[0]?.iso_2
    )
    if (deferredPromise) {
      return (
        <DeferredStripeWrapper
          stripePromise={deferredPromise}
          currencyCode={cart.currency_code}
        >
          {children}
        </DeferredStripeWrapper>
      )
    }
    return children
  }

  const { key, promise } = stripeForProvider(paymentSession.provider_id)

  return (
    <StripeWrapper
      paymentSession={paymentSession}
      stripeKey={key}
      stripePromise={promise}
    >
      {children}
    </StripeWrapper>
  )
}
