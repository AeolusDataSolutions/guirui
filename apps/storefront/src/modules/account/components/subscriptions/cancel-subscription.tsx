"use client"

import { cancelSubscription, pauseSubscription } from "@lib/data/subscriptions"
import ErrorMessage from "@modules/checkout/components/error-message"
import { useActionState, useEffect, useState } from "react"
import ActionForm, { IDLE_STATE } from "./action-form"

type CancelSubscriptionProps = {
  subscriptionId: string
  canPause: boolean
  onCancelled: (message: string) => void
}

export default function CancelSubscription({ subscriptionId, canPause, onCancelled }: CancelSubscriptionProps) {
  const [open, setOpen] = useState(false)
  const [state, formAction, pending] = useActionState(cancelSubscription, IDLE_STATE)
  useEffect(() => {
    if (state.status === "success" && state.message) onCancelled(state.message)
  }, [state, onCancelled])

  if (!open) {
    return <button type="button" className="hover:text-ember underline underline-offset-4 w-fit transition-colors label-eyebrow" onClick={() => setOpen(true)} data-testid="cancel-subscription-open">Cancel subscription</button>
  }

  return (
    <div className="border-t border-mist pt-6 flex flex-col gap-5" data-testid="cancel-subscription-panel">
      {canPause && (
        <div className="flex flex-col gap-3 pb-5 border-b border-mist">
          <p className="font-sans text-sm text-ink-soft leading-relaxed">Need a break? Pausing stops deliveries and charges until you resume.</p>
          <ActionForm action={pauseSubscription} subscriptionId={subscriptionId} label="Pause instead" pendingLabel="Pausing…" data-testid="pause-instead-button" />
        </div>
      )}
      <form action={formAction} className="flex flex-col gap-3">
        <input type="hidden" name="subscription_id" value={subscriptionId} />
        <p className="font-sans text-xs text-ink-muted leading-relaxed">Cancelling stops future renewals and deliveries.</p>
        <button type="submit" disabled={pending} className="btn-secondary w-fit" data-testid="confirm-cancellation-button">{pending ? "Cancelling…" : "Confirm cancellation"}</button>
        <ErrorMessage error={state.error} data-testid="cancellation-error" />
      </form>
      <button type="button" className="hover:text-ink underline underline-offset-4 w-fit transition-colors label-eyebrow" onClick={() => setOpen(false)} disabled={pending}>Keep my subscription</button>
    </div>
  )
}
