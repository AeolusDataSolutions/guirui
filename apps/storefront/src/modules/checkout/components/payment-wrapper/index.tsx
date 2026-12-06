"use client"

import { isStripeLike } from "@lib/constants"
import { stripeForProvider } from "@lib/stripe"
import { HttpTypes } from "@medusajs/types"
import React from "react"
import StripeWrapper from "./stripe-wrapper"

type PaymentWrapperProps = {
  cart: HttpTypes.StoreCart
  children: React.ReactNode
}

const PaymentWrapper: React.FC<PaymentWrapperProps> = ({ cart, children }) => {
  const paymentSession = cart.payment_collection?.payment_sessions?.find(
    (s) => s.status === "pending"
  )

  const { key, promise } = stripeForProvider(paymentSession?.provider_id)

  if (paymentSession && isStripeLike(paymentSession.provider_id) && promise) {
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

  return <div>{children}</div>
}

export default PaymentWrapper
