"use client"

import {
  requestAmbassadorStatusLink,
  type StatusRequestFormState,
} from "@lib/data/ambassador-status"
import { FormEvent, startTransition, useActionState } from "react"

const initialState: StatusRequestFormState = { status: "idle" }

const fieldClass = "storefront-field w-full px-3 py-2.5 text-base"
const labelClass = "text-storefront-small font-medium text-ink"

export default function AmbassadorStatusRequestForm() {
  const [state, action, pending] = useActionState(
    requestAmbassadorStatusLink,
    initialState
  )

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    startTransition(() => action(data))
  }

  if (state.status === "success") {
    return (
      <p
        role="status"
        data-testid="ambassador-status-request-success"
        className="text-ink"
      >
        If that email belongs to a Guirui ambassador, we&rsquo;ve sent a
        24-hour link to view your referrals and payouts.
      </p>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-6 max-w-md"
      data-testid="ambassador-status-request-form"
    >
      <div className="flex flex-col gap-2">
        <label htmlFor="ambassador-status-email" className={labelClass}>
          Ambassador email
        </label>
        <input
          id="ambassador-status-email"
          name="email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          className={fieldClass}
          data-testid="ambassador-status-email-input"
        />
      </div>

      {/* Honeypot: hidden from people and screen readers; bots fill it in. */}
      <div
        aria-hidden="true"
        className="absolute left-[-9999px] h-0 w-0 overflow-hidden"
      >
        <label htmlFor="status-company-website">Company website</label>
        <input
          id="status-company-website"
          name="company_website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div aria-live="polite">
        {state.status === "error" && state.message && (
          <p role="alert" className="text-storefront-small text-ember">
            {state.message}
          </p>
        )}
      </div>

      <div>
        <button
          type="submit"
          disabled={pending}
          className="btn-ink"
          data-testid="ambassador-status-submit"
        >
          {pending ? "Sending..." : "Email me a link"}
        </button>
      </div>
    </form>
  )
}
