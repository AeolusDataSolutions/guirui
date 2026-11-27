"use client"

import { pauseSubscription, requestCancellation } from "@lib/data/subscriptions"
import { CANCELLATION_REASON_CATEGORIES } from "@lib/util/subscriptions"
import NativeSelect from "@modules/common/components/native-select"
import { useState } from "react"
import ActionForm from "./action-form"

type CancelSubscriptionProps = {
  subscriptionId: string
  /** Offer "Pause instead" first; only sensible while the subscription runs. */
  canPause: boolean
}

export default function CancelSubscription({
  subscriptionId,
  canPause,
}: CancelSubscriptionProps) {
  const [open, setOpen] = useState(false)

  if (!open) {
    return (
      <button
        type="button"
        className="font-mono text-xs uppercase tracking-label text-ink-muted hover:text-ember underline underline-offset-4 w-fit transition-colors"
        onClick={() => setOpen(true)}
        data-testid="cancel-subscription-open"
      >
        Cancel subscription
      </button>
    )
  }

  return (
    <div
      className="bg-paper-light border border-mist p-6 flex flex-col gap-5"
      data-testid="cancel-subscription-panel"
    >
      {canPause && (
        <div className="flex flex-col gap-3 pb-5 border-b border-mist">
          <p className="font-sans text-sm text-ink-soft leading-relaxed">
            Need a break? Pausing stops deliveries and charges until you resume.
          </p>
          <ActionForm
            action={pauseSubscription}
            subscriptionId={subscriptionId}
            label="Pause instead"
            pendingLabel="Pausing…"
            data-testid="pause-instead-button"
          />
        </div>
      )}

      <ActionForm
        action={requestCancellation}
        subscriptionId={subscriptionId}
        label="Request cancellation"
        pendingLabel="Sending…"
        data-testid="request-cancellation-button"
      >
        <p className="font-sans text-sm text-ink-soft">
          Tell us why you are leaving. This is optional.
        </p>
        <NativeSelect
          name="reason_category"
          placeholder="Reason (optional)"
          defaultValue=""
          aria-label="Reason for cancelling"
          data-testid="cancellation-reason"
        >
          {CANCELLATION_REASON_CATEGORIES.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
        <textarea
          name="notes"
          rows={3}
          maxLength={500}
          aria-label="Anything else you would like us to know"
          placeholder="Anything else you would like us to know"
          className="w-full border border-mist-strong bg-paper-light p-3 font-sans text-sm text-ink focus:border-matcha focus:outline-none"
          data-testid="cancellation-notes"
        />
        <p className="font-sans text-xs text-ink-muted leading-relaxed">
          Cancellation is a request. We confirm it by email, and your next
          renewal stays scheduled until we do.
        </p>
      </ActionForm>

      <button
        type="button"
        className="font-mono text-xs uppercase tracking-label text-ink-muted hover:text-ink underline underline-offset-4 w-fit transition-colors"
        onClick={() => setOpen(false)}
      >
        Keep my subscription
      </button>
    </div>
  )
}
