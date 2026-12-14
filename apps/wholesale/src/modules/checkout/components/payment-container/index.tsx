"use client"

import { getPaymentInfo } from "@/lib/constants"
import { StripeContext } from "@/modules/checkout/components/payment-wrapper/stripe-wrapper"
import Divider from "@/modules/common/components/divider"
import Radio from "@/modules/common/components/radio"
import SkeletonCardDetails from "@/modules/skeletons/components/skeleton-card-details"
import { Radio as RadioGroupOption } from "@headlessui/react"
import { Text, clx } from "@medusajs/ui"
import { PaymentElement } from "@stripe/react-stripe-js"
import { useTranslations } from "next-intl"
import React, { useContext } from "react"
import {
  PaymentPreviewCapture,
  type CapturePaymentPreviewRef,
} from "./payment-preview-capture"

type PaymentContainerProps = {
  paymentProviderId: string
  selectedPaymentOptionId: string | null
  disabled?: boolean
  children?: React.ReactNode
}

const PaymentContainer: React.FC<PaymentContainerProps> = ({
  paymentProviderId,
  selectedPaymentOptionId,
  disabled = false,
  children,
}) => {
  const t = useTranslations("CheckoutPayment")
  const paymentInfo = getPaymentInfo(paymentProviderId)
  const selected = selectedPaymentOptionId === paymentProviderId

  return (
    <>
      <RadioGroupOption
        key={paymentProviderId}
        value={paymentProviderId}
        disabled={disabled}
        className={clx(
          "flex cursor-pointer flex-col gap-y-2 py-2 text-small-regular",
          { "text-ink": selected }
        )}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-x-4">
            <Radio checked={selected} />
            <Text className="text-base-regular">
              {paymentInfo ? t(paymentInfo.title) : paymentProviderId}
            </Text>
          </div>
          <span className="text-ui-fg-base">{paymentInfo?.icon}</span>
        </div>
        {children}
      </RadioGroupOption>
      <Divider />
    </>
  )
}

export default PaymentContainer

const PAYMENT_ELEMENT_OPTIONS = { layout: "tabs" as const }

export const StripePaymentContainer = ({
  paymentProviderId,
  selectedPaymentOptionId,
  disabled = false,
  setError,
  setPaymentComplete,
  onPaymentTypeChange,
  captureRef,
  locked = false,
  soleProvider = false,
}: Omit<PaymentContainerProps, "children"> & {
  setError: (error: string | null) => void
  setPaymentComplete: (complete: boolean) => void
  onPaymentTypeChange?: (type: string) => void
  captureRef?: CapturePaymentPreviewRef
  /** Hide the card form while the payment session is being replaced. */
  locked?: boolean
  /** Omit the redundant outer radio row when Stripe is the only provider. */
  soleProvider?: boolean
}) => {
  const t = useTranslations("CheckoutPayment")
  const stripeReady = useContext(StripeContext)
  const isSelected = soleProvider || selectedPaymentOptionId === paymentProviderId

  const element = isSelected ? (
    stripeReady && !locked ? (
      <div className="my-4 transition-all duration-150 ease-in-out">
        {!soleProvider && (
          <Text className="txt-medium-plus text-ui-fg-base mb-1">
            {t("paymentDetails")}
          </Text>
        )}
        {captureRef && <PaymentPreviewCapture captureRef={captureRef} />}
        <PaymentElement
          options={PAYMENT_ELEMENT_OPTIONS}
          onChange={(e) => {
            setError(null)
            setPaymentComplete(e.complete)
            onPaymentTypeChange?.(e.value.type)
          }}
          onLoadError={(e) => {
            setPaymentComplete(false)
            setError(e.error?.message ?? t("loadFailed"))
          }}
        />
      </div>
    ) : (
      <div className="my-4">
        <SkeletonCardDetails />
      </div>
    )
  ) : null

  if (soleProvider) {
    return (
      <>
        {element}
        <Divider />
      </>
    )
  }

  return (
    <PaymentContainer
      paymentProviderId={paymentProviderId}
      selectedPaymentOptionId={selectedPaymentOptionId}
      disabled={disabled}
    >
      {element}
    </PaymentContainer>
  )
}
