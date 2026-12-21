"use client"
import { checkoutErrorMessage } from "@lib/util/stale-server-action"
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
import { isPaidByGiftCard, isPaymentStepReady } from "@lib/util/payment-ready"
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
import { useCheckoutPayment } from "@modules/checkout/components/payment-wrapper/checkout-payment-context"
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
  const {
    selectedProviderId: selectedPaymentMethod,
    paymentElementComplete: paymentComplete,
    detailsConfirmed,
    selectProvider,
    setPaymentElementComplete,
    setDetailsConfirmed,
  } = useCheckoutPayment()

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // What the shopper entered, for the collapsed summary. Never holds more than
  // brand / last4 / expiry / method type.
  const [paymentSummary, setPaymentSummary] = useState<PaymentSummary | null>(
    null
  )
  const [paymentType, setPaymentType] = useState<string | null>(null)
  const capturePreviewRef = useRef<CapturePaymentPreview | null>(null)

  // Restore after a reload. Sessions only exist from Place Order on, so the
  // summary is keyed by the cart.
  useEffect(() => {
    setPaymentSummary(readStoredPaymentSummary(cart.id))
  }, [cart.id])

  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const isOpen = searchParams.get("step") === "payment"

  const subscribing = isSubscriptionCart(cart)
  const step = searchParams.get("step")

  // Only for providers that need a session before Place Order (the manual
  // test provider). Stripe-like methods start theirs at Place Order. Subscription
  // carts sync their price first.
  const startPaymentSession = async (providerId: string) => {
    if (!subscribing) {
      await initiatePaymentSession(cart, { provider_id: providerId })
      return
    }

    const result = await initiateSubscriptionPaymentSession(cart, providerId)
    if (!result.ok) {
      throw new Error(result.error)
    }
  }

  // Picking a method never creates a session: the entered details must not
  // depend on one, so cart changes cannot wipe them.
  const setPaymentMethod = (method: string) => {
    setError(null)
    selectProvider(method)
    setPaymentSummary(null)
    setPaymentType(null)
    clearStoredPaymentSummary()
  }

  // Details can only change while this step is open; ignore a late "incomplete"
  // report from a collapsed step so Review is not lost.
  const handlePaymentComplete = (complete: boolean) => {
    setPaymentElementComplete(complete)
    if (!complete && step === "payment") {
      setDetailsConfirmed(false)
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

  const paidByGiftcard = isPaidByGiftCard(
    cart as Parameters<typeof isPaidByGiftCard>[0]
  )

  const hasShippingMethods = (cart?.shipping_methods?.length ?? 0) !== 0

  // Stripe-like methods are done once the shopper confirmed their details
  // (in memory); cart changes that drop sessions do not touch that.
  const paymentStepReady = isPaymentStepReady({
    cart: cart as Parameters<typeof isPaymentStepReady>[0]["cart"],
    selectedProviderId: selectedPaymentMethod,
    detailsConfirmed,
  })
  const paymentReady = paidByGiftcard || (hasShippingMethods && paymentStepReady)

  const createQueryString = useCallback(
    (name: string, value: string) => {
      const params = new URLSearchParams(searchParams)
      params.set(name, value)

      return params.toString()
    },
    [searchParams]
  )

  // A reload empties the Payment Element, so Review cannot rely on details
  // that are no longer in memory: reopen Payment. (Cart changes do not drop
  // them, so they never land here.)
  useEffect(() => {
    if (step === "review" && hasShippingMethods && !paymentReady) {
      router.replace(pathname + "?" + createQueryString("step", "payment"), {
        scroll: false,
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, hasShippingMethods, paymentReady])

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
    cartId: string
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
    writeStoredPaymentSummary(cartId, next)
    return "ok"
  }

  const summaryMethodLabel = paymentSummary
    ? formatPaymentMethodType(paymentSummary.type)
    : paymentInfoMap[selectedPaymentMethod]?.title || selectedPaymentMethod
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
      if (isStripeLike(selectedPaymentMethod)) {
        // No session here: it is created at Place Order. This only validates
        // and records what was entered.
        const outcome = await capturePaymentSummary(cart.id)
        if (outcome === "invalid") {
          return
        }
        setDetailsConfirmed(true)
        // Client-only step change. router.push fetches the page from the
        // server, and when that fetch fails (expired session, a deploy that
        // changed the build, a network blip) Next falls back to a full page
        // load that wipes the card typed into Stripe's iframe, silently. The
        // review step needs nothing new from the server here.
        window.history.pushState(
          null,
          "",
          pathname + "?" + createQueryString("step", "review")
        )
        return
      } else if (selectedPaymentMethod) {
        const hasSession = cart.payment_collection?.payment_sessions?.some(
          (session) =>
            session.status === "pending" &&
            session.provider_id === selectedPaymentMethod
        )
        if (!hasSession) {
          await startPaymentSession(selectedPaymentMethod)
        }
      }

      router.push(pathname + "?" + createQueryString("step", "review"), {
        scroll: false,
      })
    } catch (err) {
      setError(checkoutErrorMessage(err, String(err)))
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
          {!paidByGiftcard &&
            availablePaymentMethods?.length === 1 &&
            isStripeLike(availablePaymentMethods[0].id) ? (
            <StripePaymentContainer
              paymentProviderId={availablePaymentMethods[0].id}
              selectedPaymentOptionId={selectedPaymentMethod}
              paymentInfoMap={paymentInfoMap}
              setError={setError}
              setPaymentComplete={handlePaymentComplete}
              onPaymentTypeChange={setPaymentType}
              captureRef={capturePreviewRef}
              soleProvider
            />
          ) : (
            !paidByGiftcard &&
            availablePaymentMethods?.length && (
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
                          setPaymentComplete={handlePaymentComplete}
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
            )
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
            Continue to review
          </EditorialButton>
        </div>

        <div className={isOpen ? "hidden" : "block"}>
          {cart && paymentReady && selectedPaymentMethod && !paidByGiftcard ? (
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
