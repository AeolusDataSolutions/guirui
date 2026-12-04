"use client"

import { FormState, submitAmbassadorApplication } from "@lib/data/marketing"
import { supportPromise } from "@lib/policies"
import { FormEvent, startTransition, useActionState } from "react"

const initial: FormState = { status: "idle" }

// Only these two countries are paid in the pilot.
const COUNTRY_OPTIONS = [
  { value: "US", label: "United States" },
  { value: "CA", label: "Canada" },
] as const

const fieldClass = "storefront-field w-full px-3 py-2.5 text-base"
const labelClass = "label-eyebrow"

function Required() {
  return (
    <span aria-hidden="true" className="text-ember">
      {" "}
      *
    </span>
  )
}

export default function AmbassadorForm() {
  const [state, action, pending] = useActionState(submitAmbassadorApplication, initial)

  // Submitting through a handler (not the form action) keeps what the visitor
  // typed if the server returns an error, instead of resetting the form.
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    startTransition(() => action(data))
  }

  if (state.status === "success") {
    return (
      <p role="status" data-testid="ambassador-success" className="text-ink">
        Thank you. We have your request, and a person on our team will write to{" "}
        {state.email}. {supportPromise.responseTime}
      </p>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-6"
      data-testid="ambassador-form"
    >
      <p className="text-storefront-small text-ink-muted">
        Fields marked <span aria-hidden="true">*</span>
        <span className="sr-only">with an asterisk</span> are required.
      </p>

      <div className="grid gap-6 small:grid-cols-2">
        <div className="flex flex-col gap-2">
          <label htmlFor="ambassador-name" className={labelClass}>
            Your name
            <Required />
          </label>
          <input
            id="ambassador-name"
            name="name"
            required
            maxLength={120}
            autoComplete="name"
            className={fieldClass}
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="ambassador-email" className={labelClass}>
            Email
            <Required />
          </label>
          <input
            id="ambassador-email"
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            className={fieldClass}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="ambassador-country" className={labelClass}>
          Country
          <Required />
        </label>
        <select
          id="ambassador-country"
          name="country"
          required
          defaultValue=""
          aria-describedby="ambassador-country-hint"
          className={fieldClass}
        >
          <option value="" disabled>
            Choose a country
          </option>
          {COUNTRY_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <p id="ambassador-country-hint" className="text-storefront-small text-ink-muted">
          The pilot pays ambassadors in the United States and Canada only.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="ambassador-where" className={labelClass}>
          Where you share
          <Required />
        </label>
        <input
          id="ambassador-where"
          name="where_you_share"
          required
          maxLength={500}
          placeholder="Links or handles: Instagram, TikTok, a blog, a café"
          className={fieldClass}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="ambassador-message" className={labelClass}>
          How you drink or use our matcha, and why you would like to join
        </label>
        <textarea
          id="ambassador-message"
          name="message"
          rows={5}
          maxLength={2000}
          className={fieldClass}
        />
      </div>

      {/* Honeypot: hidden from people and screen readers; bots fill it in. */}
      <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="ambassador-company-website">Company website</label>
        <input
          id="ambassador-company-website"
          name="company_website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div aria-live="polite" data-testid="ambassador-status">
        {state.status === "error" && (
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
          data-testid="ambassador-submit"
        >
          {pending ? "Sending..." : "Ask to join"}
        </button>
      </div>
    </form>
  )
}
