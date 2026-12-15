import { Radio as RadioGroupOption } from "@headlessui/react"
import { EditorialRadioDot } from "@modules/checkout/components/editorial-controls"
import { clx } from "@modules/common/components/ui"
import React, { useContext, type JSX } from "react"

import { isManual } from "@lib/constants"
import SkeletonCardDetails from "@modules/skeletons/components/skeleton-card-details"
import { PaymentElement } from "@stripe/react-stripe-js"
import PaymentTest from "../payment-test"
import {
  PaymentPreviewCapture,
  type CapturePaymentPreviewRef,
} from "./payment-preview-capture"
import { StripeContext } from "../payment-wrapper/stripe-wrapper"

type PaymentContainerProps = {
  paymentProviderId: string
  selectedPaymentOptionId: string | null
  disabled?: boolean
  paymentInfoMap: Record<string, { title: string; icon: JSX.Element }>
  children?: React.ReactNode
}

const PaymentContainer: React.FC<PaymentContainerProps> = ({
  paymentProviderId,
  selectedPaymentOptionId,
  paymentInfoMap,
  disabled = false,
  children,
}) => {
  const isDevelopment = process.env.NODE_ENV === "development"
  const isSelected = selectedPaymentOptionId === paymentProviderId

  return (
    <RadioGroupOption
      key={paymentProviderId}
      value={paymentProviderId}
      disabled={disabled}
      className={clx(
        "flex min-h-[56px] flex-col justify-center gap-y-2 cursor-pointer py-4 border rounded-none px-5 mb-2.5 transition-colors focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
        disabled
          ? "border-mist-strong opacity-50 cursor-not-allowed"
          : isSelected
            ? "border-ink/60 bg-paper-deep"
            : "border-mist-strong hover:border-ink/60"
      )}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-x-4 flex-wrap gap-y-1">
          <EditorialRadioDot checked={isSelected} />
          <span className="font-sans text-sm text-ink">
            {paymentInfoMap[paymentProviderId]?.title || paymentProviderId}
          </span>
          {isManual(paymentProviderId) && isDevelopment && (
            <PaymentTest className="hidden small:inline-flex" />
          )}
        </div>
        <span className="justify-self-end text-ink shrink-0">
          {paymentInfoMap[paymentProviderId]?.icon}
        </span>
      </div>
      {isManual(paymentProviderId) && isDevelopment && (
        <PaymentTest className="small:hidden text-[10px] w-fit" />
      )}
      {children}
    </RadioGroupOption>
  )
}

export default PaymentContainer

const PAYMENT_ELEMENT_OPTIONS = { layout: "tabs" as const }

export const StripePaymentContainer = ({
  paymentProviderId,
  selectedPaymentOptionId,
  paymentInfoMap,
  disabled = false,
  setError,
  setPaymentComplete,
  onPaymentTypeChange,
  captureRef,
  soleProvider = false,
}: Omit<PaymentContainerProps, "children"> & {
  setError: (error: string | null) => void
  setPaymentComplete: (complete: boolean) => void
  onPaymentTypeChange?: (type: string) => void
  captureRef?: CapturePaymentPreviewRef
  /** Omit the redundant outer radio row when Stripe is the only provider. */
  soleProvider?: boolean
}) => {
  const stripeReady = useContext(StripeContext)
  const isSelected = soleProvider || selectedPaymentOptionId === paymentProviderId

  const element = isSelected ? (
    stripeReady ? (
      <div className="my-4 min-h-[189px] transition-all duration-150 ease-in-out">
        {!soleProvider && (
          <span className="block font-sans text-sm font-medium text-ink mb-3">
            Enter your payment details:
          </span>
        )}
        {captureRef && <PaymentPreviewCapture captureRef={captureRef} />}
        <PaymentElement
          options={PAYMENT_ELEMENT_OPTIONS}
          onChange={(e) => {
            setError(null)
            setPaymentComplete(e.complete)
            onPaymentTypeChange?.(e.value.type)
          }}
          // Without a handler Stripe.js reports a failed mount as an
          // unhandled "payment Element loaderror" and the option renders
          // blank with no explanation. Surface it in the checkout's own
          // error slot instead.
          onLoadError={(e) => {
            setPaymentComplete(false)
            setError(
              e.error?.message ?? "Could not load the payment methods."
            )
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
    return element
  }

  return (
    <PaymentContainer
      paymentProviderId={paymentProviderId}
      selectedPaymentOptionId={selectedPaymentOptionId}
      paymentInfoMap={paymentInfoMap}
      disabled={disabled}
    >
      {element}
    </PaymentContainer>
  )
}
