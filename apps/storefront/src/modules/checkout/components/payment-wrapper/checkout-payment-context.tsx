"use client"

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react"

export type CheckoutPaymentState = {
  /** Provider the shopper picked ("" before a choice is made). */
  selectedProviderId: string
  /** The Payment Element reports the entered details as complete. */
  paymentElementComplete: boolean
  /** The shopper pressed "Continue to review" with these details. */
  detailsConfirmed: boolean
  selectProvider: (providerId: string) => void
  setPaymentElementComplete: (complete: boolean) => void
  setDetailsConfirmed: (confirmed: boolean) => void
}

const CheckoutPaymentContext = createContext<CheckoutPaymentState | null>(null)

/**
 * In-memory checkout payment state shared by the Payment step and Review. It
 * lives above the Stripe Elements and is never keyed by the payment session,
 * so a cart change that drops the session leaves it (and the entered details)
 * alone.
 */
export const CheckoutPaymentProvider = ({
  initialProviderId = "",
  initialDetailsConfirmed = false,
  children,
}: {
  initialProviderId?: string
  initialDetailsConfirmed?: boolean
  children: ReactNode
}) => {
  const [selectedProviderId, setSelectedProviderId] =
    useState(initialProviderId)
  const [paymentElementComplete, setPaymentElementComplete] = useState(false)
  const [detailsConfirmed, setDetailsConfirmed] = useState(
    initialDetailsConfirmed
  )

  // Details belong to one method: switching provider starts over.
  const selectProvider = useCallback(
    (providerId: string) => {
      if (providerId === selectedProviderId) {
        return
      }
      setSelectedProviderId(providerId)
      setPaymentElementComplete(false)
      setDetailsConfirmed(false)
    },
    [selectedProviderId]
  )

  const value = useMemo<CheckoutPaymentState>(
    () => ({
      selectedProviderId,
      paymentElementComplete,
      detailsConfirmed,
      selectProvider,
      setPaymentElementComplete,
      setDetailsConfirmed,
    }),
    [selectedProviderId, paymentElementComplete, detailsConfirmed, selectProvider]
  )

  return (
    <CheckoutPaymentContext.Provider value={value}>
      {children}
    </CheckoutPaymentContext.Provider>
  )
}

export const useCheckoutPayment = (): CheckoutPaymentState => {
  const value = useContext(CheckoutPaymentContext)
  if (!value) {
    throw new Error(
      "useCheckoutPayment must be used inside <CheckoutPaymentProvider>."
    )
  }
  return value
}
