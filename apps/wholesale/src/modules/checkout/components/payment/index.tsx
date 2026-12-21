"use client"

import { checkoutErrorMessage } from "@/lib/util/stale-server-action"
import { getPaymentInfo, isStripeLike } from "@/lib/constants"
import { initiatePaymentSession } from "@/lib/data/cart"
import { features } from "@/lib/features"
import { isFreeCart } from "@/lib/util/samples"
import {
  formatCardExpiry,
  formatCardLabel,
  formatPaymentMethodType,
  readStoredPaymentSummary,
  writeStoredPaymentSummary,
  type PaymentSummary,
} from "@/lib/util/payment-summary"
import { needsNewPaymentSession, replacementStep } from "@/lib/util/standing-order"
import ErrorMessage from "@/modules/checkout/components/error-message"
import PaymentContainer, {
  StripePaymentContainer,
} from "@/modules/checkout/components/payment-container"
import type { CapturePaymentPreview } from "@/modules/checkout/components/payment-container/payment-preview-capture"
import Button from "@/modules/common/components/button"
import Divider from "@/modules/common/components/divider"
import { ApprovalStatusType, type B2BCart } from "@/types"
import { RadioGroup } from "@headlessui/react"
import { CheckCircleSolid, CreditCard } from "@medusajs/icons"
import type { HttpTypes } from "@medusajs/types"
import Container from "@/modules/common/components/panel"
import { Heading, Text, clx } from "@medusajs/ui"
import { useTranslations } from "next-intl"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useRef, useState, useTransition } from "react"

const Payment = ({
  cart,
  availablePaymentMethods,
}: {
  cart: B2BCart
  availablePaymentMethods: HttpTypes.StorePaymentProvider[]
}) => {
  const t = useTranslations("CheckoutPayment")

  const activeSession = cart.payment_collection?.payment_sessions?.find(
    (session) =>
      session.status === "pending" && isStripeLike(session.provider_id)
  )

  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const isOpen = searchParams.get("step") === "payment"
  const redirectStatus = searchParams.get("redirect_status")
  const stepKey = `${isOpen}:${redirectStatus ?? ""}`

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(() =>
    isOpen && redirectStatus === "failed" ? t("authorizationFailed") : null
  )
  const [paymentComplete, setPaymentComplete] = useState(false)
  const [paymentType, setPaymentType] = useState<string>("card")
  const [paymentSummary, setPaymentSummary] = useState<PaymentSummary | null>(
    () => (typeof window !== "undefined" ? readStoredPaymentSummary(cart.id) : null)
  )
  const capturePreviewRef = useRef<CapturePaymentPreview | null>(null)
  const soleStripeProviderId =
    availablePaymentMethods.length === 1 &&
    isStripeLike(availablePaymentMethods[0].id)
      ? availablePaymentMethods[0].id
      : null

  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(
    activeSession?.provider_id ?? soleStripeProviderId ?? ""
  )
  const autoInitiatedCartIdRef = useRef<string | null>(null)
  const [prevStepKey, setPrevStepKey] = useState(stepKey)

  if (prevStepKey !== stepKey) {
    setPrevStepKey(stepKey)
    setError(
      isOpen && redirectStatus === "failed" ? t("authorizationFailed") : null
    )
  }

  // The cart's repeat choice decides whether Stripe keeps the card for later.
  // A session started the other way is replaced, and until it is the card form
  // stays hidden and Continue disabled, so no card is entered on a session that
  // would save it wrongly. A failed replacement is retried a few times, then
  // the buyer can try again.
  const [attempts, setAttempts] = useState(0)
  const [inFlight, startReplacing] = useTransition()
  const stale = Boolean(
    activeSession && needsNewPaymentSession(cart, activeSession)
  )
  const step = replacementStep({ stale, inFlight, attempts })
  // A card entered on the stale session does not carry over to its
  // replacement: Continue waits until a card is entered on the new one.
  if (stale && paymentComplete) {
    setPaymentComplete(false)
  }
  const staleProviderId = stale ? activeSession?.provider_id : undefined

  useEffect(() => {
    if (
      !isOpen ||
      !soleStripeProviderId ||
      activeSession ||
      isFreeCart(cart) ||
      autoInitiatedCartIdRef.current === cart.id
    ) {
      return
    }
    autoInitiatedCartIdRef.current = cart.id

    initiatePaymentSession(cart, { provider_id: soleStripeProviderId }).catch(
      (err) => {
        autoInitiatedCartIdRef.current = null
        setError(checkoutErrorMessage(err, t("initializeFailed")))
      }
    )
  }, [isOpen, soleStripeProviderId, activeSession, cart, t])

  useEffect(() => {
    if (step !== "replace" || !staleProviderId) {
      return
    }
    startReplacing(async () => {
      try {
        await initiatePaymentSession(cart, { provider_id: staleProviderId })
      } catch (err) {
        setError(checkoutErrorMessage(err, t("initializeFailed")))
      } finally {
        // Counted whether or not it worked, so a session that cannot match
        // stops after a few tries instead of looping.
        setAttempts((count) => count + 1)
      }
    })
  }, [step, cart, staleProviderId, t])

  const retryReplacement = () => {
    setError(null)
    setAttempts(0)
  }

  const cartApprovalStatus = features.approvals
    ? cart.approval_status?.status
    : undefined

  const paymentReady =
    !!activeSession && (cart.shipping_methods?.length ?? 0) > 0

  const createQueryString = useCallback(
    (name: string, value: string) => {
      const params = new URLSearchParams(searchParams)
      params.set(name, value)

      return params.toString()
    },
    [searchParams]
  )

  const handleEdit = () => {
    router.push(pathname + "?" + createQueryString("step", "payment"), {
      scroll: false,
    })
  }

  const setPaymentMethod = async (method: string) => {
    setError(null)
    setSelectedPaymentMethod(method)
    if (isStripeLike(method)) {
      try {
        await initiatePaymentSession(cart, { provider_id: method })
      } catch (err) {
        setError(checkoutErrorMessage(err, t("initializeFailed")))
      }
    }
  }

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

  const handleSubmit = async () => {
    setIsLoading(true)
    try {
      const shouldInputPaymentDetails =
        isStripeLike(selectedPaymentMethod) && !activeSession

      const checkActiveSession =
        activeSession?.provider_id === selectedPaymentMethod

      if (!checkActiveSession) {
        await initiatePaymentSession(cart, {
          provider_id: selectedPaymentMethod,
        })
      }

      if (!shouldInputPaymentDetails) {
        if (isStripeLike(selectedPaymentMethod)) {
          const outcome = await capturePaymentSummary(cart.id)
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
      setError(checkoutErrorMessage(err, t("initializeFailed")))
    } finally {
      setIsLoading(false)
    }
  }

  const activePaymentInfo = getPaymentInfo(activeSession?.provider_id)
  const summaryMethodLabel = paymentSummary
    ? formatPaymentMethodType(paymentSummary.type)
    : activePaymentInfo
      ? t(activePaymentInfo.title)
      : (activeSession?.provider_id ?? "")
  const summaryCardLabel =
    paymentSummary?.type === "card" && paymentSummary.last4
      ? formatCardLabel(paymentSummary.brand, paymentSummary.last4)
      : null
  const summaryExpiry = summaryCardLabel
    ? formatCardExpiry(paymentSummary?.expMonth, paymentSummary?.expYear)
    : null

  if (isFreeCart(cart)) {
    return (
      <Container>
        <Heading level="h2" className="text-storefront-card-lg">
          {t("heading")}
        </Heading>
        <p className="pt-2 text-ink-soft" data-testid="nothing-to-pay">
          {t("nothingToPay")}
        </p>
      </Container>
    )
  }

  return (
    <Container>
      <div className="flex flex-col gap-y-2">
        <div className="flex flex-row items-center justify-between w-full">
          <Heading
            level="h2"
            className={clx("flex flex-row text-storefront-card-lg gap-x-2 items-center", {
              "opacity-50 pointer-events-none select-none":
                !isOpen && !paymentReady,
            })}
          >
            {t("heading")}
            {!isOpen && paymentReady && <CheckCircleSolid />}
          </Heading>
          {!isOpen &&
            paymentReady &&
            cartApprovalStatus !== ApprovalStatusType.PENDING && (
              <Text>
                <button
                  type="button"
                  onClick={handleEdit}
                  className="min-h-11 px-2 text-sm text-ink underline underline-offset-4 hover:text-matcha"
                  data-testid="edit-payment-button"
                >
                  {t("edit")}
                </button>
              </Text>
            )}
        </div>
        {(isOpen || (cart && paymentReady && activeSession)) && <Divider />}
      </div>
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
          {availablePaymentMethods.length === 1 &&
          isStripeLike(availablePaymentMethods[0].id) ? (
            <StripePaymentContainer
              paymentProviderId={availablePaymentMethods[0].id}
              selectedPaymentOptionId={selectedPaymentMethod}
              setError={setError}
              setPaymentComplete={setPaymentComplete}
              onPaymentTypeChange={setPaymentType}
              captureRef={capturePreviewRef}
              locked={stale}
              soleProvider
            />
          ) : (
            availablePaymentMethods.length > 0 && (
              <RadioGroup
                value={selectedPaymentMethod}
                onChange={(value: string) => setPaymentMethod(value)}
              >
                {availablePaymentMethods.map((provider) => (
                  <div key={provider.id}>
                    {isStripeLike(provider.id) ? (
                      <StripePaymentContainer
                        paymentProviderId={provider.id}
                        selectedPaymentOptionId={selectedPaymentMethod}
                        setError={setError}
                        setPaymentComplete={setPaymentComplete}
                        onPaymentTypeChange={setPaymentType}
                        captureRef={capturePreviewRef}
                        locked={stale}
                      />
                    ) : (
                      <PaymentContainer
                        paymentProviderId={provider.id}
                        selectedPaymentOptionId={selectedPaymentMethod}
                      />
                    )}
                  </div>
                ))}
              </RadioGroup>
            )
          )}

          <div className="flex flex-col gap-y-2 items-end">
            <ErrorMessage
              error={error}
              data-testid="payment-method-error-message"
            />
            {step === "failed" && (
              <button
                type="button"
                onClick={retryReplacement}
                className="min-h-11 px-2 text-sm text-ink underline underline-offset-4 hover:text-matcha"
                data-testid="retry-payment-session-button"
              >
                {t("retry")}
              </button>
            )}

            <Button
              size="large"
              className="mt-6"
              onClick={handleSubmit}
              isLoading={isLoading}
              disabled={
                stale ||
                (isStripeLike(selectedPaymentMethod) &&
                  Boolean(activeSession) &&
                  !paymentComplete) ||
                !selectedPaymentMethod
              }
              data-testid="submit-payment-button"
            >
              {!activeSession && isStripeLike(selectedPaymentMethod)
                ? t("enterDetails")
                : t("continueReview")}
            </Button>
          </div>
        </div>

        <div className={isOpen ? "hidden" : "block"}>
          {cart && paymentReady && activeSession ? (
            <div className="grid grid-cols-1 xsmall:grid-cols-2 gap-6 w-full pt-3 font-sans text-sm text-ink-soft">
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
                      {activePaymentInfo?.icon || <CreditCard />}
                    </span>
                    <span className="text-ink">{summaryCardLabel}</span>
                    {summaryExpiry && (
                      <span className="text-ink-soft/70">{summaryExpiry}</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </Container>
  )
}

export default Payment
