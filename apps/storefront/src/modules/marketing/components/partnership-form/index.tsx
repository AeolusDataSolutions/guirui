"use client"

import { FormState, submitPartnershipInquiry } from "@lib/data/marketing"
import { supportPromise } from "@lib/policies"
import { FormEvent, startTransition, useActionState, useState } from "react"

const initial: FormState = { status: "idle" }

export const PARTNERSHIP_TYPE_OPTIONS = [
  { value: "cafe-feature", label: "Cafés" },
  { value: "tasting-popup", label: "Tastings and pop-ups" },
  { value: "sampling", label: "Sampling" },
  { value: "collaboration", label: "Collaborations" },
  { value: "corporate-gifting", label: "Corporate gifting" },
  { value: "creator", label: "Creators" },
  { value: "other", label: "Something else" },
] as const

const COUNTRY_OPTIONS = [
  { value: "US", label: "United States" },
  { value: "CA", label: "Canada" },
  { value: "Other", label: "Other" },
] as const

const REACH_OPTIONS = [
  { value: "not-sure", label: "Not sure" },
  { value: "under-1k", label: "Fewer than 1,000" },
  { value: "1k-10k", label: "1,000 to 10,000" },
  { value: "10k-50k", label: "10,000 to 50,000" },
  { value: "over-50k", label: "More than 50,000" },
] as const

const fieldClass = "storefront-field w-full px-3 py-2.5 text-base"
const labelClass = "label-eyebrow"
const typesErrorId = "partnership-types-error"

function Required() {
  return (
    <span aria-hidden="true" className="text-ember">
      {" "}
      *
    </span>
  )
}

export default function PartnershipForm() {
  const [state, action, pending] = useActionState(submitPartnershipInquiry, initial)
  const [types, setTypes] = useState<string[]>([])
  const [typesError, setTypesError] = useState(false)

  const toggleType = (value: string) => {
    setTypesError(false)
    setTypes((current) =>
      current.includes(value)
        ? current.filter((type) => type !== value)
        : [...current, value]
    )
  }

  // Submitting through a handler (not the form action) keeps what the visitor
  // typed if the server returns an error, instead of resetting the form.
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (types.length === 0) {
      setTypesError(true)
      return
    }
    const data = new FormData(event.currentTarget)
    startTransition(() => action(data))
  }

  if (state.status === "success") {
    return (
      <p role="status" data-testid="partnership-success" className="text-ink">
        Thank you. We have your note and will write to {state.email}.{" "}
        {supportPromise.responseTime}
        {state.newsletterAccepted && (
          <>
            {" "}
            Check your inbox to confirm your newsletter signup.
          </>
        )}
      </p>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-6"
      data-testid="partnership-form"
    >
      <p className="text-storefront-small text-ink-muted">
        Fields marked <span aria-hidden="true">*</span>
        <span className="sr-only">with an asterisk</span> are required.
      </p>

      <div className="grid gap-6 small:grid-cols-2">
        <div className="flex flex-col gap-2">
          <label htmlFor="partnership-name" className={labelClass}>
            Your name
            <Required />
          </label>
          <input
            id="partnership-name"
            name="name"
            required
            maxLength={120}
            autoComplete="name"
            className={fieldClass}
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="partnership-email" className={labelClass}>
            Email
            <Required />
          </label>
          <input
            id="partnership-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            className={fieldClass}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="partnership-organization" className={labelClass}>
          Business or organization
          <Required />
        </label>
        <input
          id="partnership-organization"
          name="organization"
          required
          maxLength={160}
          autoComplete="organization"
          className={fieldClass}
        />
      </div>

      <fieldset
        className="flex flex-col gap-2"
        aria-describedby={typesError ? typesErrorId : undefined}
      >
        <legend className={`${labelClass} mb-2`}>
          How would you like to work together?
          <Required />
        </legend>
        {PARTNERSHIP_TYPE_OPTIONS.map(({ value, label }) => (
          <label
            key={value}
            className="flex items-center gap-3 font-sans text-sm text-ink"
          >
            <input
              type="checkbox"
              name="partnership_types"
              value={value}
              checked={types.includes(value)}
              onChange={() => toggleType(value)}
              className="accent-ink"
            />
            <span>{label}</span>
          </label>
        ))}
        {typesError && (
          <p id={typesErrorId} role="alert" className="text-storefront-small text-ember">
            Choose at least one way to work together.
          </p>
        )}
      </fieldset>

      <div className="grid gap-6 small:grid-cols-2">
        <div className="flex flex-col gap-2">
          <label htmlFor="partnership-country" className={labelClass}>
            Country
          </label>
          <select
            id="partnership-country"
            name="country"
            defaultValue="US"
            className={fieldClass}
          >
            {COUNTRY_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="partnership-city" className={labelClass}>
            City
          </label>
          <input
            id="partnership-city"
            name="city"
            maxLength={120}
            autoComplete="address-level2"
            className={fieldClass}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="partnership-website" className={labelClass}>
          Website or social handles
        </label>
        <input
          id="partnership-website"
          name="website_or_social"
          maxLength={300}
          className={fieldClass}
        />
      </div>

      <div className="grid gap-6 small:grid-cols-2">
        <div className="flex flex-col gap-2">
          <label htmlFor="partnership-reach" className={labelClass}>
            Audience or customers you reach
          </label>
          <select
            id="partnership-reach"
            name="audience_reach"
            defaultValue="not-sure"
            className={fieldClass}
          >
            {REACH_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="partnership-timeline" className={labelClass}>
            Timeline
          </label>
          <input
            id="partnership-timeline"
            name="timeline"
            maxLength={160}
            placeholder="For example, this spring"
            className={fieldClass}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="partnership-message" className={labelClass}>
          Tell us about your idea
        </label>
        <textarea
          id="partnership-message"
          name="message"
          rows={5}
          maxLength={2000}
          className={fieldClass}
        />
      </div>

      <label className="flex items-start gap-3 font-sans text-sm text-ink">
        <input
          type="checkbox"
          name="marketing_consent"
          className="mt-1 accent-ink"
        />
        <span>
          Send me letters from the mountain: harvest news, brewing notes and
          first access to small lots. Unsubscribe anytime.
        </span>
      </label>

      {/* Honeypot: hidden from people and screen readers; bots fill it in. */}
      <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="partnership-company-website">Company website</label>
        <input
          id="partnership-company-website"
          name="company_website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div aria-live="polite" data-testid="partnership-status">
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
          data-testid="partnership-submit"
        >
          {pending ? "Sending..." : "Send"}
        </button>
      </div>
    </form>
  )
}
