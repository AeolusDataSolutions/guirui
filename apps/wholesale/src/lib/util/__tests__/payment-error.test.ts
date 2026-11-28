import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { it } from "node:test"

import { resolveConfirmPaymentOutcome } from "../payment-error.ts"

const messages = {
  failed: "We couldn't process your payment. Please try again.",
  processing:
    "Your payment is still processing. Please wait a moment and check your order, or try again.",
  incomplete:
    "Your payment wasn't completed. Please try again or use another card.",
}

it("completes when paymentIntent succeeds or requires capture without an error", () => {
  for (const status of ["succeeded", "requires_capture"] as const) {
    assert.deepEqual(
      resolveConfirmPaymentOutcome({ paymentIntent: { status } }, messages),
      { shouldComplete: true }
    )
  }
})

it("shows a processing message without completing when status is processing", () => {
  assert.deepEqual(
    resolveConfirmPaymentOutcome(
      { paymentIntent: { status: "processing" } },
      messages
    ),
    { shouldComplete: false, errorMessage: messages.processing }
  )
})

it("shows an incomplete message without completing for other non-terminal statuses", () => {
  for (const status of [
    "requires_action",
    "requires_payment_method",
    "requires_confirmation",
    "canceled",
  ] as const) {
    assert.deepEqual(
      resolveConfirmPaymentOutcome({ paymentIntent: { status } }, messages),
      { shouldComplete: false, errorMessage: messages.incomplete }
    )
  }

  assert.deepEqual(
    resolveConfirmPaymentOutcome({ paymentIntent: undefined }, messages),
    { shouldComplete: false, errorMessage: messages.incomplete }
  )
})

it("completes when an error accompanies an already authorized PaymentIntent", () => {
  for (const status of ["succeeded", "requires_capture"] as const) {
    assert.deepEqual(
      resolveConfirmPaymentOutcome(
        {
          error: {
            type: "invalid_request_error",
            message: "Already confirmed",
            payment_intent: { status } as never,
          },
        },
        messages
      ),
      { shouldComplete: true }
    )
  }
})

it("returns card error messages directly and falls back for setup errors", () => {
  assert.deepEqual(
    resolveConfirmPaymentOutcome(
      {
        error: {
          type: "card_error",
          message: "Your card was declined.",
        },
      },
      messages
    ),
    { shouldComplete: false, errorMessage: "Your card was declined." }
  )

  const originalError = console.error
  console.error = () => {}
  try {
    assert.deepEqual(
      resolveConfirmPaymentOutcome(
        {
          error: {
            type: "api_error",
            message: "Internal error",
          },
        },
        messages
      ),
      { shouldComplete: false, errorMessage: messages.failed }
    )
  } finally {
    console.error = originalError
  }
})

it("defines the CheckoutPayment processing and incomplete translation keys", () => {
  const enUs = JSON.parse(
    readFileSync(
      new URL("../../../../messages/en-US.json", import.meta.url),
      "utf8"
    )
  ) as { CheckoutPayment?: Record<string, string> }

  assert.ok(enUs.CheckoutPayment?.processing)
  assert.ok(enUs.CheckoutPayment?.incomplete)
})
