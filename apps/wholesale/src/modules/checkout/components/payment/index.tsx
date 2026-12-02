"use client"

import { getPaymentInfo, isStripeLike } from "@/lib/constants"
import { initiatePaymentSession } from "@/lib/data/cart"
import { features } from "@/lib/features"
import { isFreeCart } from "@/lib/util/samples"
import { needsNewPaymentSession } from "@/lib/util/standing-order"
import ErrorMessage from "@/modules/checkout/components/error-message"
import PaymentContainer, {
  StripePaymentContainer,
} from "@/modules/checkout/components/payment-container"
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
import { useCallback, useEffect, useRef, useState } from "react"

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
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(
    activeSession?.provider_id ?? ""
  )
  const [prevStepKey, setPrevStepKey] = useState(stepKey)

  if (prevStepKey !== stepKey) {
    setPrevStepKey(stepKey)
    setError(
      isOpen && redirectStatus === "failed" ? t("authorizationFailed") : null
    )
  }

  // The cart's repeat choice decides whether Stripe keeps the card for later.
  // A session started the other way is replaced once per visit to this page,
  // so a card is never saved without the choice and a choice never lacks a
  // saved card, and a session that cannot match cannot cause a loop.
  const replacedStaleSession = useRef(false)
  const staleSessionId =
    activeSession && needsNewPaymentSession(cart, activeSession)
      ? activeSession.id
      : null
  const staleProviderId = staleSessionId ? activeSession?.provider_id : null

  useEffect(() => {
    if (!staleSessionId || !staleProviderId || replacedStaleSession.current) {
      return
    }
    replacedStaleSession.current = true
    initiatePaymentSession(cart, { provider_id: staleProviderId }).catch(
      (err) => {
        setError(err instanceof Error ? err.message : t("initializeFailed"))
      }
    )
  }, [cart, staleSessionId, staleProviderId, t])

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
        setError(err instanceof Error ? err.message : t("initializeFailed"))
      }
    }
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
        return router.push(
          pathname + "?" + createQueryString("step", "review"),
          {
            scroll: false,
          }
        )
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("initializeFailed"))
    } finally {
      setIsLoading(false)
    }
  }

  const activePaymentInfo = getPaymentInfo(activeSession?.provider_id)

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
        <div className={isOpen ? "block" : "hidden"}>
          {availablePaymentMethods.length > 0 && (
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
          )}

          <div className="flex flex-col gap-y-2 items-end">
            <ErrorMessage
              error={error}
              data-testid="payment-method-error-message"
            />

            <Button
              size="large"
              className="mt-6"
              onClick={handleSubmit}
              isLoading={isLoading}
              disabled={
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
            <div className="flex items-center gap-x-1 w-full pt-2">
              <div className="flex flex-col w-1/3">
                <Text
                  className="txt-medium text-ui-fg-subtle"
                  data-testid="payment-method-summary"
                >
                  {activePaymentInfo
                    ? t(activePaymentInfo.title)
                    : activeSession.provider_id}
                </Text>
              </div>
              <div className="flex flex-col w-1/3">
                <div
                  className="flex gap-2 txt-medium text-ui-fg-subtle items-center"
                  data-testid="payment-details-summary"
                >
                  <span className="flex h-7 w-fit items-center">
                    {activePaymentInfo?.icon || <CreditCard />}
                  </span>
                  <Text>
                    {activePaymentInfo
                      ? t(activePaymentInfo.title)
                      : activeSession.provider_id}
                  </Text>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </Container>
  )
}

export default Payment
