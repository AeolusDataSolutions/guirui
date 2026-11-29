"use client"

import useRefreshOnSuccess from "@lib/hooks/use-refresh-on-success"
import type { SubscriptionActionState } from "@lib/util/subscription-types"
import ErrorMessage from "@modules/checkout/components/error-message"
import { clx } from "@modules/common/components/ui"
import { useActionState } from "react"
import { useFormStatus } from "react-dom"

export const IDLE_STATE: SubscriptionActionState = {
  status: "idle",
  message: null,
  error: null,
}

type SubscriptionAction = (
  state: SubscriptionActionState,
  formData: FormData
) => Promise<SubscriptionActionState>

type ActionFormProps = {
  action: SubscriptionAction
  subscriptionId: string
  label: string
  pendingLabel?: string
  variant?: "ink" | "outline" | "matcha"
  /** Extra fields (reason, card id, ...) rendered above the button. */
  children?: React.ReactNode
  className?: string
  "data-testid"?: string
}

function SubmitButton({
  label,
  pendingLabel,
  variant,
  testId,
}: {
  label: string
  pendingLabel: string
  variant: "ink" | "outline" | "matcha"
  testId?: string
}) {
  const { pending } = useFormStatus()

  return (
    <button
      type="submit"
      disabled={pending}
      className={clx(
        variant === "matcha"
          ? "btn-matcha"
          : variant === "ink"
          ? "btn-ink"
          : "btn-outline",
        "w-fit"
      )}
      data-testid={testId}
    >
      {pending ? pendingLabel : label}
    </button>
  )
}

/**
 * A form that runs one subscription action, shows its error or confirmation
 * and refreshes the page when it succeeds.
 */
export default function ActionForm({
  action,
  subscriptionId,
  label,
  pendingLabel = "Working…",
  variant = "outline",
  children,
  className,
  "data-testid": testId,
}: ActionFormProps) {
  const [state, formAction] = useActionState(action, IDLE_STATE)
  useRefreshOnSuccess(state)

  return (
    <form action={formAction} className={clx("flex flex-col gap-3", className)}>
      <input type="hidden" name="subscription_id" value={subscriptionId} />
      {children}
      <SubmitButton
        label={label}
        pendingLabel={pendingLabel}
        variant={variant}
        testId={testId}
      />
      <ErrorMessage
        error={state.error}
        data-testid={testId && `${testId}-error`}
      />
      {state.status === "success" && state.message && (
        <p className="text-small-regular text-ink" role="status">
          {state.message}
        </p>
      )}
    </form>
  )
}
