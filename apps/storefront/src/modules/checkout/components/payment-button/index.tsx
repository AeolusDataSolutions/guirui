"use client"

import { isManual, isStripeLike } from "@lib/constants"
import { placeOrder } from "@lib/data/cart"
import { placeSubscriptionOrder } from "@lib/data/subscriptions"
import { isSubscriptionCart } from "@lib/util/subscriptions"
import { HttpTypes } from "@medusajs/types"
import { EditorialButton } from "@modules/checkout/components/editorial-controls"
import { isPostHogConfigured } from "@modules/layout/components/cookie-notice"
import { useElements, useStripe } from "@stripe/react-stripe-js"
import { useParams, useRouter } from "next/navigation"
import React, { useState } from "react"
import posthog from "posthog-js"
import ErrorMessage from "../error-message"

type PaymentButtonProps = {
  cart: HttpTypes.StoreCart
  /** Subscription carts need the auto-renewal checkbox ticked. */
  subscriptionAcknowledged?: boolean
  "data-testid": string
}

type CheckoutResult =
  | { error: string }
  | { confirmationPath: string }

async function completeCheckout(
  cart: HttpTypes.StoreCart
): Promise<CheckoutResult> {
  if (isSubscriptionCart(cart)) {
    const result = await placeSubscriptionOrder(cart.id, {
      redirectOnSuccess: false,
    })
    return result.ok
      ? { confirmationPath: result.confirmationPath }
      : { error: result.error }
  }

  try {
    const result = await placeOrder(undefined, { redirectOnSuccess: false })
    if (result && "confirmationPath" in result) {
      return { confirmationPath: result.confirmationPath }
    }
    return { error: "We could not confirm your order. Please try again." }
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) }
  }
}

const captureOrderPlaced = (cart: HttpTypes.StoreCart) => {
  if (isPostHogConfigured()) {
    posthog.capture("checkout_order_placed", {
      currency: cart.currency_code,
      item_count: cart.items?.length ?? 0,
      order_total: cart.total,
      purchase_mode: isSubscriptionCart(cart) ? "subscription" : "one_time",
    })
  }
}

const PaymentButton: React.FC<PaymentButtonProps> = ({
  cart,
  subscriptionAcknowledged = false,
  "data-testid": dataTestId,
}) => {
  const notReady =
    !cart ||
    !cart.shipping_address ||
    !cart.billing_address ||
    !cart.email ||
    (cart.shipping_methods?.length ?? 0) < 1 ||
    (isSubscriptionCart(cart) && !subscriptionAcknowledged)

  const paymentSession = cart.payment_collection?.payment_sessions?.[0]

  switch (true) {
    case isStripeLike(paymentSession?.provider_id):
      return (
        <StripePaymentButton
          notReady={notReady}
          cart={cart}
          data-testid={dataTestId}
        />
      )
    case isManual(paymentSession?.provider_id):
      return (
        <ManualTestPaymentButton
          cart={cart}
          notReady={notReady}
          data-testid={dataTestId}
        />
      )
    default:
      return (
        <EditorialButton size="large" disabled>
          Select a payment method
        </EditorialButton>
      )
  }
}

const StripePaymentButton = ({
  cart,
  notReady,
  "data-testid": dataTestId,
}: {
  cart: HttpTypes.StoreCart
  notReady: boolean
  "data-testid"?: string
}) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const router = useRouter()

  const onPaymentCompleted = async () => {
    const result = await completeCheckout(cart)
    if ("error" in result) {
      setErrorMessage(result.error)
      setSubmitting(false)
      return
    }

    captureOrderPlaced(cart)
    router.push(result.confirmationPath)
  }

  const stripe = useStripe()
  const elements = useElements()
  const { countryCode } = useParams()

  const disabled = !stripe || !elements ? true : false

  const handlePayment = async () => {
    if (!stripe || !elements || !cart) {
      return
    }

    setSubmitting(true)

    await stripe
      .confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/api/payment-return?cart_id=${cart.id}&country_code=${countryCode}`,
          payment_method_data: {
            billing_details: {
              name:
                cart.billing_address?.first_name +
                " " +
                cart.billing_address?.last_name,
              address: {
                city: cart.billing_address?.city ?? undefined,
                country: cart.billing_address?.country_code ?? undefined,
                line1: cart.billing_address?.address_1 ?? undefined,
                line2: cart.billing_address?.address_2 ?? undefined,
                postal_code: cart.billing_address?.postal_code ?? undefined,
                state: cart.billing_address?.province ?? undefined,
              },
              email: cart.email,
              phone: cart.billing_address?.phone ?? undefined,
            },
          },
        },
        // Only leave the site when the selected method actually requires it, so
        // card payments still complete inline.
        redirect: "if_required",
      })
      .then(({ error, paymentIntent }) => {
        if (error) {
          const pi = error.payment_intent

          if (
            (pi && pi.status === "requires_capture") ||
            (pi && pi.status === "succeeded")
          ) {
            onPaymentCompleted()
            return
          }

          setErrorMessage(error.message || null)
          setSubmitting(false)
          return
        }

        if (
          paymentIntent.status === "requires_capture" ||
          paymentIntent.status === "succeeded"
        ) {
          onPaymentCompleted()
          return
        }

        setSubmitting(false)
      })
  }

  return (
    <>
      <EditorialButton
        disabled={disabled || notReady}
        onClick={handlePayment}
        size="large"
        isLoading={submitting}
        data-testid={dataTestId}
      >
        Place order
      </EditorialButton>
      <ErrorMessage
        error={errorMessage}
        data-testid="stripe-payment-error-message"
      />
    </>
  )
}

const ManualTestPaymentButton = ({
  cart,
  notReady,
}: {
  cart: HttpTypes.StoreCart
  notReady: boolean
  "data-testid"?: string
}) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const router = useRouter()

  const onPaymentCompleted = async () => {
    const result = await completeCheckout(cart)
    if ("error" in result) {
      setErrorMessage(result.error)
      setSubmitting(false)
      return
    }

    captureOrderPlaced(cart)
    router.push(result.confirmationPath)
  }

  const handlePayment = () => {
    setSubmitting(true)

    onPaymentCompleted()
  }

  return (
    <>
      <EditorialButton
        disabled={notReady}
        isLoading={submitting}
        onClick={handlePayment}
        size="large"
        data-testid="submit-order-button"
      >
        Place order
      </EditorialButton>
      <ErrorMessage
        error={errorMessage}
        data-testid="manual-payment-error-message"
      />
    </>
  )
}

export default PaymentButton
