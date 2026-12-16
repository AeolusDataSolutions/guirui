"use client"

import { canadaStripeProviderId, isStripeLike } from "@lib/constants"
import { stripeForProvider, stripeForRegion } from "@lib/stripe"
import { toStripeMinorUnits } from "@lib/util/stripe-amount"
import { resolveStripeProviderId } from "@lib/util/stripe-provider"
import { isSubscriptionCart } from "@lib/util/subscriptions"
import { HttpTypes } from "@medusajs/types"
import React from "react"
import {
  CheckoutPaymentProvider,
  useCheckoutPayment,
} from "./checkout-payment-context"
import { DeferredStripeWrapper } from "./stripe-wrapper"

type PaymentWrapperProps = {
  cart: HttpTypes.StoreCart
  availablePaymentMethods?: { id: string }[]
  children: React.ReactNode
}

const ElementsShell: React.FC<PaymentWrapperProps> = ({
  cart,
  availablePaymentMethods = [],
  children,
}) => {
  const { selectedProviderId } = useCheckoutPayment()
  const countryCode = cart.region?.countries?.[0]?.iso_2

  // The Stripe account follows the provider whose session Place Order starts:
  // the selected one, else the region's Stripe-like provider. Never just the
  // currency, so the Elements and the PaymentIntent cannot be on two accounts.
  const providerId = resolveStripeProviderId({
    selected: selectedProviderId,
    available: availablePaymentMethods,
    currencyCode: cart.currency_code,
    countryCode,
  })
  const stripePromise = providerId
    ? stripeForProvider(providerId).promise
    : stripeForRegion(cart.currency_code, countryCode)

  if (!stripePromise) {
    return <div>{children}</div>
  }

  const accountKey = providerId
    ? providerId === canadaStripeProviderId
      ? "ca"
      : "default"
    : `region-${cart.currency_code}`
  // Match Payment's own mount condition so Elements never holds both the real
  // Payment Element and the inert fallback at the same time (e.g. when a cart
  // is cleared to total 0 without gift cards).
  const paidByGiftcard =
    Boolean((cart as { gift_cards?: unknown[] }).gift_cards?.length) &&
    (cart.total ?? 0) === 0
  const realPaymentElementMounts =
    !paidByGiftcard && isStripeLike(selectedProviderId)

  return (
    <DeferredStripeWrapper
      stripePromise={stripePromise}
      accountKey={accountKey}
      currencyCode={cart.currency_code}
      amount={toStripeMinorUnits(cart.total, cart.currency_code)}
      saveForRenewals={isSubscriptionCart(cart)}
      hiddenPaymentElement={!realPaymentElementMounts}
    >
      {children}
    </DeferredStripeWrapper>
  )
}

const PaymentWrapper: React.FC<PaymentWrapperProps> = (props) => {
  const { cart, availablePaymentMethods = [] } = props
  const pendingSession = cart.payment_collection?.payment_sessions?.find(
    (session) => session.status === "pending"
  )
  // A single method on offer is preselected: the shopper has no real choice.
  const initialProviderId =
    pendingSession?.provider_id ??
    (availablePaymentMethods.length === 1 ? availablePaymentMethods[0].id : "")

  return (
    <CheckoutPaymentProvider initialProviderId={initialProviderId}>
      <ElementsShell {...props} />
    </CheckoutPaymentProvider>
  )
}

export default PaymentWrapper
