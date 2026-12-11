"use client"
import { createTransferRequest } from "@lib/data/orders"
import { CheckCircleMiniSolid, XCircleSolid } from "@medusajs/icons"
import { IconButton, Input, Text } from "@modules/common/components/ui"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import { useActionState, useEffect, useState } from "react"

type TransferRequestFormProps = {
  /** The signed-in customer's email, offered as the likely checkout email. */
  defaultEmail?: string | null
}

export default function TransferRequestForm({
  defaultEmail,
}: TransferRequestFormProps) {
  const [showSuccess, setShowSuccess] = useState(false)

  const [state, formAction] = useActionState(createTransferRequest, {
    success: false,
    error: null,
    email: null,
  })

  useEffect(() => {
    if (state.success && state.email) {
      setShowSuccess(true)
    }
  }, [state])

  return (
    <div className="border-t border-mist pt-8 flex flex-col gap-y-4 w-full">
      <div className="grid sm:grid-cols-2 items-center gap-x-8 gap-y-4 w-full">
        <div className="flex flex-col gap-y-1.5">
          <h3 className="editorial-heading text-storefront-mobile-heading">Order transfers</h3>
          <p className="font-sans text-sm text-ink-soft leading-relaxed">
            Can&apos;t find an order?
            <br /> Add a past guest order to your account with its order number
            and the email you used at checkout.
          </p>
        </div>
        <form
          action={formAction}
          className="flex flex-col gap-y-1 sm:items-end"
        >
          <div className="flex flex-col gap-y-3 w-full">
            <label className="sr-only" htmlFor="transfer-order-number">
              Order number
            </label>
            <Input
              id="transfer-order-number"
              className="w-full"
              name="order_number"
              placeholder="e.g. 9"
              inputMode="numeric"
              autoComplete="off"
              required
            />
            <label className="sr-only" htmlFor="transfer-email">
              Email used at checkout
            </label>
            <Input
              id="transfer-email"
              className="w-full"
              name="email"
              type="email"
              placeholder="Email used at checkout"
              defaultValue={defaultEmail ?? ""}
              autoComplete="email"
              required
            />
            <SubmitButton
              variant="secondary"
              size="small"
              className="w-fit whitespace-nowrap self-end"
            >
              Request transfer
            </SubmitButton>
          </div>
        </form>
      </div>
      {!state.success && state.error && (
        <Text role="alert" className="text-sm text-ember text-right">
          {state.error}
        </Text>
      )}
      {showSuccess && (
        <div className="flex justify-between p-4 bg-paper-deep w-full self-stretch items-center text-ink">
          <div className="flex gap-x-3 items-center">
            <CheckCircleMiniSolid className="w-4 h-4 text-matcha shrink-0" />
            <div className="flex flex-col gap-y-1">
              <Text className="text-sm font-medium text-ink">
                Transfer requested
              </Text>
              <Text className="text-xs text-ink-soft">
                Check {state.email} for a link to confirm the transfer.
              </Text>
            </div>
          </div>
          <IconButton
            className="h-fit"
            onClick={() => setShowSuccess(false)}
          >
            <XCircleSolid className="w-4 h-4 text-ink-muted" />
          </IconButton>
        </div>
      )}
    </div>
  )
}
