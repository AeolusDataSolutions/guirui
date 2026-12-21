"use client"

import { isManual, isStripeLike } from "@lib/constants"
import {
  getPendingPaymentClientSecret,
  initiatePaymentSession,
  placeOrder,
} from "@lib/data/cart"
import {
  initiateSubscriptionPaymentSession,
  placeMixedSubscriptionOrder,
  placeSubscriptionOrder,
} from "@lib/data/subscriptions"
import { checkoutErrorMessage } from "@lib/util/stale-server-action"
import {
  isMixedSubscriptionCheckoutCart,
  isSubscriptionCart,
} from "@lib/util/subscriptions"
import { HttpTypes } from "@medusajs/types"
import { EditorialButton } from "@modules/checkout/components/editorial-controls"
import { useElements, useStripe } from "@stripe/react-stripe-js"
import { useParams } from "next/navigation"
import React, { useState } from "react"
import ErrorMessage from "../error-message"
import { useCheckoutPayment } from "../payment-wrapper/checkout-payment-context"

type PaymentButtonProps = {
  cart: HttpTypes.StoreCart
  /** Subscription carts need the auto-renewal checkbox ticked. */
  subscriptionAcknowledged?: boolean
  "data-testid": string
}

/**
 * Completes the cart. A mixed subscription cart goes through the mixed route;
 * a single subscription cart keeps the subscribe route, and any other cart is
 * completed as before. Returns an error message, or null when the call
 * redirected to the confirmation page.
 */
async function completeCheckout(
  cart: HttpTypes.StoreCart
): Promise<string | null> {
  if (isMixedSubscriptionCheckoutCart(cart)) {
    const result = await placeMixedSubscriptionOrder(cart.id)
    return result.error
  }

  if (isSubscriptionCart(cart)) {
    const result = await placeSubscriptionOrder(cart.id)
    return result.error
  }

  try {
    await placeOrder()
    return null
  } catch (err) {
    return checkoutErrorMessage(err, String(err))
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

  // The shopper's choice decides, not whichever session Medusa lists first:
  // a Stripe session no longer exists until Place Order. Only a cart with no
  // choice at all (fully covered by a gift card) falls back to its session.
  const { selectedProviderId } = useCheckoutPayment()
  const providerId =
    selectedProviderId ||
    cart.payment_collection?.payment_sessions?.[0]?.provider_id

  switch (true) {
    case isStripeLike(providerId):
      return (
        <StripePaymentButton
          notReady={notReady}
          cart={cart}
          providerId={providerId as string}
          data-testid={dataTestId}
        />
      )
    case isManual(providerId):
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

/**
 * A pending session for the provider whose amount matches the cart, created
 * now if there is none (deferred intent: the PaymentIntent is made at Place
 * Order, never earlier). Returns its client secret, or an error message.
 */
async function ensurePaymentSession(
  cart: HttpTypes.StoreCart,
  providerId: string
): Promise<{ clientSecret: string } | { error: string }> {
  const subscribing = isSubscriptionCart(cart)

  const existing = await getPendingPaymentClientSecret(cart.id, providerId, {
    requireSavedCard: subscribing,
  })
  if (existing) {
    return { clientSecret: existing }
  }

  if (subscribing) {
    const started = await initiateSubscriptionPaymentSession(cart, providerId)
    if (!started.ok) {
      return { error: started.error }
    }
  } else {
    await initiatePaymentSession(cart, { provider_id: providerId })
  }

  const created = await getPendingPaymentClientSecret(cart.id, providerId)
  return created
    ? { clientSecret: created }
    : { error: "Could not start the payment. Please try again." }
}

const StripePaymentButton = ({
  cart,
  providerId,
  notReady,
  "data-testid": dataTestId,
}: {
  cart: HttpTypes.StoreCart
  providerId: string
  notReady: boolean
  "data-testid"?: string
}) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const onPaymentCompleted = async () => {
    const error = await completeCheckout(cart)
    if (error) {
      setErrorMessage(error)
    }
    setSubmitting(false)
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
    setErrorMessage(null)

    try {
      // Validates what the shopper entered and collects it for confirmation.
      const { error: submitError } = await elements.submit()
      if (submitError) {
        setErrorMessage(
          submitError.message ?? "Please check your payment details."
        )
        setSubmitting(false)
        return
      }

      const session = await ensurePaymentSession(cart, providerId)
      if ("error" in session) {
        setErrorMessage(session.error)
        setSubmitting(false)
        return
      }

      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        clientSecret: session.clientSecret,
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

      if (error) {
        const pi = error.payment_intent

        if (
          (pi && pi.status === "requires_capture") ||
          (pi && pi.status === "succeeded")
        ) {
          await onPaymentCompleted()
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
        await onPaymentCompleted()
        return
      }

      setSubmitting(false)
    } catch (err) {
      setErrorMessage(checkoutErrorMessage(err, "Could not place the order."))
      setSubmitting(false)
    }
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

  const onPaymentCompleted = async () => {
    const error = await completeCheckout(cart)
    if (error) {
      setErrorMessage(error)
    }
    setSubmitting(false)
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
