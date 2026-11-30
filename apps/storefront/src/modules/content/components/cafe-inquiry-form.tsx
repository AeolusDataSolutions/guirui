"use client"

import { FormState, submitCafeInquiry } from "@lib/data/marketing"
import { identify } from "@lib/klaviyo"
import { useActionState, useEffect, useId } from "react"

const initial: FormState = { status: "idle" }

const GRADES = [
  "01 Mist",
  "02 Dew",
  "03 Grove",
  "04 Ridge",
  "05 Summit",
  "07 Ember",
]

const field =
  "w-full min-h-[48px] bg-paper-light border border-mist-strong px-3.5 py-2.5 font-sans text-base text-ink transition-colors focus:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-matcha"

export default function CafeInquiryForm() {
  const [state, action, pending] = useActionState(submitCafeInquiry, initial)
  const idPrefix = useId()
  const nameId = `${idPrefix}-name`
  const emailId = `${idPrefix}-email`
  const businessId = `${idPrefix}-business`
  const cityId = `${idPrefix}-city`
  const countryId = `${idPrefix}-country`
  const volumeId = `${idPrefix}-volume`
  const messageId = `${idPrefix}-message`
  const consentId = `${idPrefix}-consent`

  useEffect(() => {
    if (state.status === "success" && state.email) {
      identify({ email: state.email, customer_type: "cafe" })
    }
  }, [state])

  if (state.status === "success") {
    return (
      <div
        className="border border-mist-strong p-8 bg-matcha-pale"
        role="status"
        data-testid="cafe-inquiry-success"
      >
        <p className="editorial-heading text-3xl">Thank you</p>
        <p className="text-base text-ink-soft leading-relaxed mt-3 max-w-[460px]">
          We have your details and will be in touch soon with wholesale pricing
          and sample availability.
        </p>
      </div>
    )
  }

  return (
    <form
      action={action}
      className="flex flex-col gap-5 bg-paper-light border border-mist-strong p-6 small:p-8"
      data-testid="cafe-inquiry-form"
    >
      <div className="grid xsmall:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={nameId} className="label-eyebrow text-ink">
            Your name <span aria-hidden>*</span>
          </label>
          <input
            id={nameId}
            name="name"
            type="text"
            required
            autoComplete="name"
            className={field}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={emailId} className="label-eyebrow text-ink">
            Email <span aria-hidden>*</span>
          </label>
          <input
            id={emailId}
            name="email"
            type="email"
            required
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            className={field}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={businessId} className="label-eyebrow text-ink">
            Café or business <span aria-hidden>*</span>
          </label>
          <input
            id={businessId}
            name="business_name"
            type="text"
            required
            autoComplete="organization"
            className={field}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={cityId} className="label-eyebrow">
            City
          </label>
          <input
            id={cityId}
            name="city"
            type="text"
            autoComplete="address-level2"
            className={field}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={countryId} className="label-eyebrow">
            Country
          </label>
          <select
            id={countryId}
            name="country"
            className={field}
            defaultValue="US"
          >
            <option value="US">United States</option>
            <option value="CA">Canada</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={volumeId} className="label-eyebrow">
            Matcha per month
          </label>
          <select
            id={volumeId}
            name="monthly_volume"
            className={field}
            defaultValue="unsure"
          >
            <option value="under-1kg">Under 1kg</option>
            <option value="1-5kg">1–5kg</option>
            <option value="5-20kg">5–20kg</option>
            <option value="over-20kg">Over 20kg</option>
            <option value="unsure">Not sure yet</option>
          </select>
        </div>
      </div>

      <fieldset className="flex flex-col gap-2.5 pt-1">
        <legend className="label-eyebrow mb-1">
          Grades you are interested in
        </legend>
        <div className="flex flex-wrap gap-2">
          {GRADES.map((g) => {
            const gradeId = `${idPrefix}-grade-${g.replace(/\s+/g, "-").toLowerCase()}`
            return (
              <label
                key={g}
                htmlFor={gradeId}
                className="min-h-[40px] flex items-center gap-2 border border-mist-strong bg-paper px-3.5 py-2 font-mono text-xs text-ink cursor-pointer transition-colors hover:border-ink has-[:checked]:bg-ink has-[:checked]:text-paper-light has-[:checked]:border-ink has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-matcha"
              >
                <input
                  id={gradeId}
                  type="checkbox"
                  name="grades"
                  value={g}
                  className="sr-only"
                />
                {g}
              </label>
            )
          })}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={messageId} className="label-eyebrow">
          Anything else?
        </label>
        <textarea
          id={messageId}
          name="message"
          placeholder="Tell us if you’d like samples"
          rows={4}
          className="w-full bg-paper-light border border-mist-strong px-3.5 py-2.5 font-sans text-base text-ink transition-colors focus:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-matcha"
        />
      </div>

      <div className="flex items-start gap-3 pt-1">
        <input
          id={consentId}
          type="checkbox"
          name="marketing_consent"
          className="mt-1 h-4 w-4 accent-matcha border border-mist-strong"
        />
        <label htmlFor={consentId} className="text-sm text-ink-soft leading-snug">
          Send me harvest updates and new-lot offers for cafés.
        </label>
      </div>

      {state.status === "error" && (
        <p className="font-mono text-xs text-ember" role="alert">
          {state.message}
        </p>
      )}

      <div className="pt-1">
        <button type="submit" disabled={pending} className="btn-ink">
          {pending ? "Sending…" : "Request wholesale pricing"}
        </button>
      </div>
    </form>
  )
}
