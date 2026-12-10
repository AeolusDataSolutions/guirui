"use client"
import { RadioGroup } from "@headlessui/react"
import { isStripeLike, paymentInfoMap } from "@lib/constants"
import { initiatePaymentSession } from "@lib/data/cart"
import {
  initiateSubscriptionPaymentSession,
  prepareSubscriptionPayment,
} from "@lib/data/subscriptions"
import {
  clearStoredPaymentSummary,
  formatCardExpiry,
  formatCardLabel,
  formatPaymentMethodType,
  readStoredPaymentSummary,
  writeStoredPaymentSummary,
  type PaymentSummary,
} from "@lib/util/payment-summary"
import { isSubscriptionCart } from "@lib/util/subscriptions"
import { CreditCard } from "@medusajs/icons"
import {
  EditorialButton,
  EditorialDivider,
  EditorialStepHeader,
} from "@modules/checkout/components/editorial-controls"
import ErrorMessage from "@modules/checkout/components/error-message"
import PaymentContainer, {
  StripePaymentContainer,
} from "@modules/checkout/components/payment-container"
import type { CapturePaymentPreview } from "@modules/checkout/components/payment-container/payment-preview-capture"
import { HttpTypes } from "@medusajs/types"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"

const Payment = ({
  cart,
  availablePaymentMethods,
}: {
  cart: HttpTypes.StoreCart
  availablePaymentMethods: { id: string }[]
}) => {
  const activeSession = cart.payment_collection?.payment_sessions?.find(
    (paymentSession) => paymentSession.status === "pending"
  )

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [paymentComplete, setPaymentComplete] = useState(false)
  // With a single method on offer it is preselected: a cart change remounts
  // this step after Medusa dropped the session, leaving no provider to
  // remember, and the shopper has no real choice to make anyway.
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(
    activeSession?.provider_id ??
      (availablePaymentMethods?.length === 1
        ? availablePaymentMethods[0].id
        : "")
  )

  // What the shopper entered, for the collapsed summary. Never holds more than
  // brand / last4 / expiry / method type.
  const [paymentSummary, setPaymentSummary] = useState<PaymentSummary | null>(
    null
  )
  const [paymentType, setPaymentType] = useState<string | null>(null)
  const capturePreviewRef = useRef<CapturePaymentPreview | null>(null)

  const activeSessionId = activeSession?.id
  const activeProviderId = activeSession?.provider_id

  // Restore after a reload, and drop the summary when the session or its
  // provider changes (a stored summary for another session is cleared).
  useEffect(() => {
    setPaymentSummary(
      activeSessionId ? readStoredPaymentSummary(activeSessionId) : null
    )
  }, [activeSessionId, activeProviderId])

  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const isOpen = searchParams.get("step") === "payment"

  const subscribing = isSubscriptionCart(cart)
  const step = searchParams.get("step")

  // Subscription carts sync their price first and save the card for renewals
  // (Stripe setup_future_usage); other carts start the session as before.
  const sessionStartInFlight = useRef(false)
  const startPaymentSession = async (providerId: string) => {
    sessionStartInFlight.current = true
    try {
      if (!subscribing) {
        await initiatePaymentSession(cart, { provider_id: providerId })
        return
      }

      const result = await initiateSubscriptionPaymentSession(cart, providerId)
      if (!result.ok) {
        throw new Error(result.error)
      }
    } finally {
      sessionStartInFlight.current = false
    }
  }

  const setPaymentMethod = async (method: string) => {
    setError(null)
    setSelectedPaymentMethod(method)
    setPaymentSummary(null)
    setPaymentType(null)
    clearStoredPaymentSummary()
    if (isStripeLike(method)) {
      try {
        await startPaymentSession(method)
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
      }
    }
  }

  // When a subscription cart reaches payment, refresh its price and replace a
  // card session that was started before it became a subscription.
  const prepared = useRef(false)
  useEffect(() => {
    if (!subscribing || prepared.current) {
      return
    }
    if (step !== "payment" && step !== "review") {
      return
    }
    prepared.current = true
    prepareSubscriptionPayment(cart).then((result) => {
      if (!result.ok) {
        setError(result.error)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subscribing, step])

  const paidByGiftcard = !!(
    (cart as unknown as Record<string, unknown>)?.gift_cards && ((cart as unknown as Record<string, unknown>)?.gift_cards as unknown[])?.length > 0 && cart?.total === 0
  )

  const paymentReady =
    (activeSession && (cart?.shipping_methods?.length ?? 0) !== 0) || paidByGiftcard

  const createQueryString = useCallback(
    (name: string, value: string) => {
      const params = new URLSearchParams(searchParams)
      params.set(name, value)

      return params.toString()
    },
    [searchParams]
  )

  const hasShippingMethods = (cart?.shipping_methods?.length ?? 0) !== 0

  // A cart change (quantity, promo, removal) makes Medusa drop the payment
  // sessions. On Review that leaves nothing to pay with, so reopen Payment.
  const reopenedPayment = useRef(false)
  useEffect(() => {
    if (activeSession) {
      reopenedPayment.current = false
      return
    }
    if (
      step === "review" &&
      hasShippingMethods &&
      !paidByGiftcard &&
      !reopenedPayment.current
    ) {
      reopenedPayment.current = true
      router.replace(pathname + "?" + createQueryString("step", "payment"), {
        scroll: false,
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSession, step, hasShippingMethods, paidByGiftcard])

  // On the open Payment step with a Stripe-like method selected but no
  // session (just dropped by a cart change), start a new one so the Payment
  // Element shows straight away. At most once per missing-session episode.
  const autoStartedSession = useRef(false)
  useEffect(() => {
    if (activeSession) {
      autoStartedSession.current = false
      return
    }
    if (
      !isOpen ||
      !hasShippingMethods ||
      paidByGiftcard ||
      !isStripeLike(selectedPaymentMethod) ||
      isLoading ||
      sessionStartInFlight.current ||
      autoStartedSession.current
    ) {
      return
    }
    autoStartedSession.current = true
    setError(null)
    startPaymentSession(selectedPaymentMethod).catch((err) => {
      setError(err instanceof Error ? err.message : String(err))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSession, isOpen, hasShippingMethods, paidByGiftcard, selectedPaymentMethod, isLoading])

  const handleEdit = () => {
    router.push(pathname + "?" + createQueryString("step", "payment"), {
      scroll: false,
    })
  }

  // Records what to show in the collapsed summary. Returns "invalid" when the
  // Payment Element rejects the details (the shopper stays on this step).
  // Card details are read only for type "card": the preview calls would
  // reopen a wallet's payment sheet.
  const capturePaymentSummary = async (
    sessionId: string
  ): Promise<"ok" | "invalid"> => {
    if (!paymentType) {
      return "ok"
    }

    let next: PaymentSummary = { type: paymentType }
    if (paymentType === "card" && capturePreviewRef.current) {
      const result = await capturePreviewRef.current()
      if (result.status === "error") {
        setError(result.message)
        return "invalid"
      }
      if (result.card) {
        next = result.card
      }
    }

    setPaymentSummary(next)
    writeStoredPaymentSummary(sessionId, next)
    return "ok"
  }

  const summaryMethodLabel = paymentSummary
    ? formatPaymentMethodType(paymentSummary.type)
    : paymentInfoMap[activeSession?.provider_id ?? ""]?.title ||
      activeSession?.provider_id
  const summaryCardLabel =
    paymentSummary?.type === "card" && paymentSummary.last4
      ? formatCardLabel(paymentSummary.brand, paymentSummary.last4)
      : null
  const summaryExpiry = summaryCardLabel
    ? formatCardExpiry(paymentSummary?.expMonth, paymentSummary?.expYear)
    : null

  const handleSubmit = async () => {
    setIsLoading(true)
    try {
      const shouldInputPaymentDetails =
        isStripeLike(selectedPaymentMethod) && !activeSession

      const checkActiveSession =
        activeSession?.provider_id === selectedPaymentMethod

      if (!checkActiveSession) {
        await startPaymentSession(selectedPaymentMethod)
      }

      if (!shouldInputPaymentDetails) {
        if (activeSession && isStripeLike(selectedPaymentMethod)) {
          const outcome = await capturePaymentSummary(activeSession.id)
          if (outcome === "invalid") {
            return
          }
        }
        return router.push(
          pathname + "?" + createQueryString("step", "review"),
          {
            scroll: false,
          }
        )
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    setError(null)
  }, [isOpen])

  return (
    <section className="bg-paper">
      <EditorialStepHeader
        title="Payment"
        isComplete={!isOpen && !!paymentReady}
        isInactive={!isOpen && !paymentReady}
        showEdit={!isOpen && !!paymentReady}
        onEdit={handleEdit}
        editTestId="edit-payment-button"
      />
      <div>
        <div
          aria-hidden={!isOpen || undefined}
          ref={(el) => {
            if (el) {
              el.inert = !isOpen
            }
          }}
          className={
            isOpen
              ? "block"
              : "fixed -left-[9999px] top-0 h-px w-px overflow-hidden opacity-0 pointer-events-none"
          }
        >
          {!paidByGiftcard && availablePaymentMethods?.length && (
            <>
              <RadioGroup
                value={selectedPaymentMethod}
                onChange={(value: string) => setPaymentMethod(value)}
              >
                {availablePaymentMethods.map((paymentMethod) => (
                  <div key={paymentMethod.id}>
                    {isStripeLike(paymentMethod.id) ? (
                      <StripePaymentContainer
                        paymentProviderId={paymentMethod.id}
                        selectedPaymentOptionId={selectedPaymentMethod}
                        paymentInfoMap={paymentInfoMap}
                        setError={setError}
                        setPaymentComplete={setPaymentComplete}
                        onPaymentTypeChange={setPaymentType}
                        captureRef={capturePreviewRef}
                      />
                    ) : (
                      <PaymentContainer
                        paymentInfoMap={paymentInfoMap}
                        paymentProviderId={paymentMethod.id}
                        selectedPaymentOptionId={selectedPaymentMethod}
                      />
                    )}
                  </div>
                ))}
              </RadioGroup>
            </>
          )}

          {paidByGiftcard && (
            <div className="flex flex-col font-sans text-sm text-ink-soft">
              <p className="label-eyebrow mb-1.5">Payment method</p>
              <p data-testid="payment-method-summary">Gift card</p>
            </div>
          )}

          <ErrorMessage
            error={error}
            data-testid="payment-method-error-message"
          />

          <EditorialButton
            size="large"
            className="mt-6"
            onClick={handleSubmit}
            isLoading={isLoading}
            disabled={
              (isStripeLike(selectedPaymentMethod) && !paymentComplete) ||
              (!selectedPaymentMethod && !paidByGiftcard)
            }
            data-testid="submit-payment-button"
          >
            {!activeSession && isStripeLike(selectedPaymentMethod)
              ? "Enter payment details"
              : "Continue to review"}
          </EditorialButton>
        </div>

        <div className={isOpen ? "hidden" : "block"}>
          {cart && paymentReady && activeSession ? (
            <div className="grid grid-cols-1 xsmall:grid-cols-2 gap-6 w-full font-sans text-sm text-ink-soft">
              <div className="flex flex-col">
                <p className="label-eyebrow mb-1.5">Payment method</p>
                <p
                  className="font-medium text-ink"
                  data-testid="payment-method-summary"
                >
                  {summaryMethodLabel}
                </p>
              </div>
              {summaryCardLabel && (
                <div className="flex flex-col">
                  <p className="label-eyebrow mb-1.5">Payment details</p>
                  <div
                    className="flex gap-2.5 items-center text-ink-soft"
                    data-testid="payment-details-summary"
                  >
                    <span className="flex items-center justify-center h-8 w-fit px-2.5 border border-mist bg-paper-light text-ink">
                      {paymentInfoMap[selectedPaymentMethod]?.icon || (
                        <CreditCard />
                      )}
                    </span>
                    <span className="text-ink">{summaryCardLabel}</span>
                    {summaryExpiry && (
                      <span className="text-ink-soft/70">{summaryExpiry}</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : paidByGiftcard ? (
            <div className="flex flex-col font-sans text-sm text-ink-soft">
              <p className="label-eyebrow mb-1.5">Payment method</p>
              <p data-testid="payment-method-summary">Gift card</p>
            </div>
          ) : null}
        </div>
      </div>
      <EditorialDivider className="mt-8" />
    </section>
  )
}

export default Payment
