"use client"

import type { PaymentSummary } from "@lib/util/payment-summary"
import { useElements, useStripe } from "@stripe/react-stripe-js"
import { useEffect, type MutableRefObject } from "react"

export type PaymentPreviewResult =
  | { status: "error"; message: string }
  | { status: "ok"; card: PaymentSummary | null }

export type CapturePaymentPreview = () => Promise<PaymentPreviewResult>

export type CapturePaymentPreviewRef =
  MutableRefObject<CapturePaymentPreview | null>

type CardPreview = {
  brand?: string | null
  last4?: string | null
  exp_month?: number | null
  exp_year?: number | null
}

const toSummary = (card: CardPreview | null | undefined): PaymentSummary | null => {
  if (!card?.last4) {
    return null
  }
  return {
    type: "card",
    brand: card.brand ?? undefined,
    last4: card.last4,
    expMonth: card.exp_month ?? undefined,
    expYear: card.exp_year ?? undefined,
  }
}

/**
 * Renders nothing. Must sit inside <Elements>: it exposes, through `captureRef`,
 * a function that reads the entered card's brand / last4 / expiry. Only
 * ever invoke it for the "card" Payment Element type: wallets would open
 * their payment sheet again.
 */
export const PaymentPreviewCapture = ({
  captureRef,
}: {
  captureRef: CapturePaymentPreviewRef
}) => {
  const stripe = useStripe()
  const elements = useElements()

  useEffect(() => {
    if (!stripe || !elements) {
      captureRef.current = null
      return
    }

    captureRef.current = async () => {
      let submitError: string | null = null
      try {
        const submitted = await elements.submit()
        submitError = submitted.error
          ? (submitted.error.message ?? "Please check your payment details.")
          : null
      } catch {
        // elements.submit() is not available for every Elements mode; the
        // preview is cosmetic, so carry on without it.
      }
      if (submitError) {
        return { status: "error", message: submitError }
      }

      try {
        const { confirmationToken } = await stripe.createConfirmationToken({
          elements,
        })
        const card = toSummary(confirmationToken?.payment_method_preview.card)
        if (card) {
          return { status: "ok", card }
        }
      } catch {
        // fall through to createPaymentMethod
      }

      try {
        const { paymentMethod } = await stripe.createPaymentMethod({ elements })
        return { status: "ok", card: toSummary(paymentMethod?.card) }
      } catch {
        return { status: "ok", card: null }
      }
    }

    return () => {
      captureRef.current = null
    }
  }, [stripe, elements, captureRef])

  return null
}
