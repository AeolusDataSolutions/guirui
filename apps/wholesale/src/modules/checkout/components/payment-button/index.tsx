"use client"

import { checkoutErrorMessage } from "@/lib/util/stale-server-action"
import { isStripeLike } from "@/lib/constants"
import { createCartApproval, placeOrder } from "@/lib/data/cart"
import { features } from "@/lib/features"
import { isFreeCart } from "@/lib/util/samples"
import { resolveConfirmPaymentOutcome } from "@/lib/util/payment-error"
import ErrorMessage from "@/modules/checkout/components/error-message"
import Button from "@/modules/common/components/button"
import { B2BCart } from "@/types"
import { ApprovalStatusType } from "@/types/approval"
import { toast } from "@medusajs/ui"
import { useElements, useStripe } from "@stripe/react-stripe-js"
import { useTranslations } from "next-intl"
import { useParams } from "next/navigation"
import React, { useState } from "react"

type PaymentButtonProps = {
  cart: B2BCart
  "data-testid": string
}

const completeCart = async (cart: B2BCart) => {
  const response = await placeOrder(cart.id).catch((err) => {
    if (!err?.message?.includes("NEXT_REDIRECT")) {
      throw err instanceof Error ? err : new Error(String(err))
    }
  })

  if (response?.type === "cart") {
    throw new Error(response.error.message)
  }
}

const PaymentButton: React.FC<PaymentButtonProps> = ({
  cart,
  "data-testid": dataTestId,
}) => {
  const t = useTranslations("CheckoutPayment")
  const notReady =
    !cart ||
    !cart.shipping_address ||
    !cart.billing_address ||
    !cart.email ||
    (cart.shipping_methods?.length ?? 0) < 1

  const { requires_admin_approval, requires_sales_manager_approval } =
    cart.company?.approval_settings || {}

  const requiresApproval =
    features.approvals &&
    (requires_admin_approval || requires_sales_manager_approval)

  const cartApprovalStatus = cart?.approval_status?.status

  if (requiresApproval && cartApprovalStatus !== ApprovalStatusType.APPROVED) {
    return <RequestApprovalButton cart={cart} notReady={notReady} />
  }

  if (isFreeCart(cart)) {
    return (
      <FreeOrderButton
        notReady={notReady}
        cart={cart}
        data-testid={dataTestId}
      />
    )
  }

  const paymentSession = cart.payment_collection?.payment_sessions?.find(
    (session) => session.status === "pending"
  )

  if (!isStripeLike(paymentSession?.provider_id)) {
    return <Button disabled>{t("selectMethod")}</Button>
  }

  return (
    <StripePaymentButton
      notReady={notReady}
      cart={cart}
      data-testid={dataTestId}
    />
  )
}

const FreeOrderButton = ({
  cart,
  notReady,
  "data-testid": dataTestId,
}: {
  cart: B2BCart
  notReady: boolean
  "data-testid"?: string
}) => {
  const t = useTranslations("CheckoutPayment")
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const handleOrder = async () => {
    setSubmitting(true)
    setErrorMessage(null)
    try {
      await completeCart(cart)
    } catch (err) {
      setErrorMessage(checkoutErrorMessage(err, t("failed")))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <Button
        className="w-full"
        disabled={notReady}
        onClick={handleOrder}
        size="large"
        isLoading={submitting}
        data-testid={dataTestId}
      >
        {t("placeOrder")}
      </Button>
      <ErrorMessage
        error={errorMessage}
        data-testid="free-order-error-message"
      />
    </>
  )
}

const RequestApprovalButton = ({
  cart,
  notReady,
}: {
  cart: B2BCart
  notReady: boolean
}) => {
  const [submitting, setSubmitting] = useState(false)

  const { requires_admin_approval, requires_sales_manager_approval } =
    cart.company?.approval_settings || {}

  const cartApprovalStatus = cart?.approval_status?.status

  const isPendingAdminApproval =
    cartApprovalStatus === ApprovalStatusType.PENDING

  const createApproval = async () => {
    setSubmitting(true)

    await createCartApproval(cart.id, cart.customer!.id).catch((err) => {
      toast.error(checkoutErrorMessage(err, "Could not request approval."))
    })

    setSubmitting(false)
  }

  return (
    <>
      <div className="flex flex-col gap-y-2">
        {/* A plain <p>: Medusa's Text merges classes and drops the custom size. */}
        <p className="text-ink-muted text-storefront-small text-center">
          {requires_admin_approval && requires_sales_manager_approval
            ? "This order requires approval by both a company admin and a sales manager."
            : requires_admin_approval
            ? "This order requires approval by a company admin."
            : "This order requires approval by a sales manager."}
        </p>
        <Button
          className="w-full"
          disabled={notReady || isPendingAdminApproval}
          onClick={createApproval}
          isLoading={submitting}
        >
          {isPendingAdminApproval ? "Approval requested" : "Request approval"}
        </Button>
      </div>
    </>
  )
}

const StripePaymentButton = ({
  cart,
  notReady,
  "data-testid": dataTestId,
}: {
  cart: B2BCart
  notReady: boolean
  "data-testid"?: string
}) => {
  const t = useTranslations("CheckoutPayment")
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const onPaymentCompleted = async () => {
    try {
      await completeCart(cart)
    } catch (err) {
      setErrorMessage(checkoutErrorMessage(err, t("failed")))
    } finally {
      setSubmitting(false)
    }
  }

  const stripe = useStripe()
  const elements = useElements()
  const { countryCode } = useParams<{ countryCode?: string }>()

  const disabled = !stripe || !elements

  const handlePayment = async () => {
    if (!stripe || !elements || !cart) {
      return
    }

    setSubmitting(true)
    setErrorMessage(null)

    const returnParams = new URLSearchParams({ cart_id: cart.id })
    if (typeof countryCode === "string" && countryCode) {
      returnParams.set("country_code", countryCode)
    }

    try {
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/api/payment-return?${returnParams}`,
          payment_method_data: {
            billing_details: {
              name: [
                cart.billing_address?.first_name,
                cart.billing_address?.last_name,
              ]
                .filter(Boolean)
                .join(" "),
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

      const outcome = resolveConfirmPaymentOutcome(
        { error, paymentIntent },
        {
          failed: t("failed"),
          processing: t("processing"),
          incomplete: t("incomplete"),
        }
      )

      if (outcome.shouldComplete) {
        await onPaymentCompleted()
        return
      }

      setErrorMessage(outcome.errorMessage)
      setSubmitting(false)
    } catch (err) {
      setErrorMessage(checkoutErrorMessage(err, t("failed")))
      setSubmitting(false)
    }
  }

  return (
    <>
      <Button
        className="w-full"
        disabled={disabled || notReady}
        onClick={handlePayment}
        size="large"
        isLoading={submitting}
        data-testid={dataTestId}
      >
        {t("placeOrder")}
      </Button>
      <ErrorMessage
        error={errorMessage}
        data-testid="stripe-payment-error-message"
      />
    </>
  )
}

export default PaymentButton
