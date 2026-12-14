"use client"

import { STRIPE_APPEARANCE } from "@lib/stripe"
import { Stripe, StripeElementsOptions } from "@stripe/stripe-js"
import { Elements, PaymentElement } from "@stripe/react-stripe-js"
import { createContext, useMemo } from "react"

/** True inside the shared Elements: the Payment Element can render. */
export const StripeContext = createContext(false)
/** True inside the shared Elements the Address Element also lives in. */
export const SharedStripeElementsContext = createContext(false)

const HIDDEN_PAYMENT_ELEMENT_OPTIONS = { layout: "accordion" as const }

// Payment mode rejects an amount of 0. A zero total never reaches Stripe (a
// gift card covers it), so keep the Elements valid with the smallest amount.
const MIN_ELEMENTS_AMOUNT = 1

type DeferredStripeWrapperProps = {
  stripePromise: Promise<Stripe | null>
  /** Identifies the Stripe account: a different one needs a new Elements. */
  accountKey: string
  currencyCode?: string | null
  /** Cart total in the currency's smallest unit. */
  amount: number
  /** Save the card for renewals: the PaymentIntent is created with it. */
  saveForRenewals?: boolean
  /** Mount an inert Payment Element (none is on the page). */
  hiddenPaymentElement?: boolean
  children: React.ReactNode
}

/**
 * One Elements instance in deferred-intent mode for the whole checkout. It
 * has no client secret, so payment sessions coming and going (cart changes)
 * never remount it and the Payment Element keeps what the shopper typed. The
 * PaymentIntent is created at Place Order and confirmed with its own secret.
 * Amount, currency and setupFutureUsage are updated in place; only a change
 * of Stripe account remounts it.
 *
 * Options mirror the backend's PaymentIntents (automatic payment methods,
 * automatic capture): no paymentMethodTypes, default captureMethod.
 */
export const DeferredStripeWrapper: React.FC<DeferredStripeWrapperProps> = ({
  stripePromise,
  accountKey,
  currencyCode,
  amount,
  saveForRenewals = false,
  hiddenPaymentElement = false,
  children,
}) => {
  const currency = (currencyCode || "usd").trim().toLowerCase()
  const elementsAmount = Math.max(amount, MIN_ELEMENTS_AMOUNT)

  const options = useMemo<StripeElementsOptions>(
    () => ({
      mode: "payment",
      amount: elementsAmount,
      currency,
      ...(saveForRenewals ? { setupFutureUsage: "off_session" as const } : {}),
      appearance: STRIPE_APPEARANCE,
    }),
    [elementsAmount, currency, saveForRenewals]
  )

  return (
    <SharedStripeElementsContext.Provider value={true}>
      <StripeContext.Provider value={true}>
        <Elements
          key={`deferred-${accountKey}`}
          options={options}
          stripe={stripePromise}
        >
          {children}
          {hiddenPaymentElement && (
            // The Address Element's autocomplete needs a Payment Element in
            // its Elements group (commit 44cd0d8). While the real one is not
            // mounted, an inert one stands in; never both (one per Elements).
            <div
              aria-hidden="true"
              ref={(el) => {
                if (el) {
                  el.inert = true
                }
              }}
              className="fixed -left-[9999px] top-0 h-px w-px overflow-hidden opacity-0 pointer-events-none"
            >
              <PaymentElement
                options={HIDDEN_PAYMENT_ELEMENT_OPTIONS}
                onLoadError={() => {}}
              />
            </div>
          )}
        </Elements>
      </StripeContext.Provider>
    </SharedStripeElementsContext.Provider>
  )
}

export default DeferredStripeWrapper
