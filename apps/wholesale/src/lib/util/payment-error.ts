import { logCommerceFailure } from "./medusa-error.ts"
import type { PaymentIntent, StripeError } from "@stripe/stripe-js"

const GENERIC_PAYMENT_ERROR =
  "We couldn't process your payment. Please try again or use a different payment method."

// Keep provider details out of both the checkout UI and browser console.
export const getPaymentErrorMessage = (
  error?: Partial<StripeError> | null,
  fallbackMessage = GENERIC_PAYMENT_ERROR
) => {
  if (!error) {
    return null
  }

  logCommerceFailure("confirmPayment", error)
  if (error.type === "card_error" && error.code === "card_declined") {
    return "Your card was declined."
  }
  if (error.type === "validation_error") {
    return "Please check your payment details and try again."
  }
  return fallbackMessage
}

export type ConfirmPaymentMessages = {
  failed: string
  processing: string
  incomplete: string
}

export type ConfirmPaymentOutcome =
  | { shouldComplete: true }
  | { shouldComplete: false; errorMessage: string }

const isCompletedStatus = (status?: string) =>
  status === "requires_capture" || status === "succeeded"

export const resolveConfirmPaymentOutcome = (
  {
    error,
    paymentIntent,
  }: {
    error?: Partial<StripeError> | null
    paymentIntent?: Pick<PaymentIntent, "status"> | null
  },
  messages: ConfirmPaymentMessages
): ConfirmPaymentOutcome => {
  if (error) {
    if (isCompletedStatus(error.payment_intent?.status)) {
      return { shouldComplete: true }
    }

    return {
      shouldComplete: false,
      errorMessage:
        getPaymentErrorMessage(error, messages.failed) ?? messages.failed,
    }
  }

  if (isCompletedStatus(paymentIntent?.status)) {
    return { shouldComplete: true }
  }

  return {
    shouldComplete: false,
    errorMessage:
      paymentIntent?.status === "processing"
        ? messages.processing
        : messages.incomplete,
  }
}
