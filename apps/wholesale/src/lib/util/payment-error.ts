import type { PaymentIntent, StripeError } from "@stripe/stripe-js"

const GENERIC_PAYMENT_ERROR =
  "We couldn't process your payment. Please try again or use a different payment method."

// Only card and validation errors are meant for customers, others describe our setup, so they're logged instead.
export const getPaymentErrorMessage = (
  error?: Partial<StripeError> | null,
  fallbackMessage = GENERIC_PAYMENT_ERROR
) => {
  if (!error) {
    return null
  }

  if (
    (error.type === "card_error" || error.type === "validation_error") &&
    error.message
  ) {
    return error.message
  }

  console.error("Payment failed", error)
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
