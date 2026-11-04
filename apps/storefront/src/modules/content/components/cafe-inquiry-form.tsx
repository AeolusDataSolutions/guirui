"use client"

import { FormState, submitCafeInquiry } from "@lib/data/marketing"
import { identify } from "@lib/klaviyo"
import { Eyebrow } from "@modules/common/components/label"
import { useActionState, useEffect } from "react"

const initial: FormState = { status: "idle" }

const GRADES = ["01 Mist", "02 Dew", "03 Grove", "04 Ridge", "05 Summit", "06 Ember"]

const field =
  "w-full bg-paper border-rule border-ink px-3 py-3 font-mono text-sm outline-none focus:bg-paper-deep"

export default function CafeInquiryForm() {
  const [state, action, pending] = useActionState(submitCafeInquiry, initial)

  useEffect(() => {
    if (state.status === "success" && state.email) {
      identify({ email: state.email, customer_type: "cafe" })
    }
  }, [state])

  if (state.status === "success") {
    return (
      <div className="label-box p-6 bg-matcha-pale" role="status" data-testid="cafe-inquiry-success">
        <p className="display text-3xl">Thank you</p>
        <p className="text-ink-soft mt-2">
          We have your details and will be in touch soon with wholesale
          pricing and Flight details for your bar.
        </p>
      </div>
    )
  }

  return (
    <form action={action} className="flex flex-col gap-4" data-testid="cafe-inquiry-form">
      <div className="grid xsmall:grid-cols-2 gap-4">
        <label className="flex flex-col gap-1">
          <Eyebrow>Your name</Eyebrow>
          <input name="name" required autoComplete="name" className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <Eyebrow>Email</Eyebrow>
          <input name="email" type="email" required autoComplete="email" className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <Eyebrow>Café or business</Eyebrow>
          <input name="business_name" required autoComplete="organization" className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <Eyebrow>City</Eyebrow>
          <input name="city" autoComplete="address-level2" className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <Eyebrow>Country</Eyebrow>
          <select name="country" className={field} defaultValue="US">
            <option value="US">United States</option>
            <option value="CA">Canada</option>
            <option value="Other">Other</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <Eyebrow>Matcha per month</Eyebrow>
          <select name="monthly_volume" className={field} defaultValue="unsure">
            <option value="under-1kg">Under 1kg</option>
            <option value="1-5kg">1–5kg</option>
            <option value="5-20kg">5–20kg</option>
            <option value="over-20kg">Over 20kg</option>
            <option value="unsure">Not sure yet</option>
          </select>
        </label>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="label-eyebrow mb-1">Grades you are interested in</legend>
        <div className="flex flex-wrap gap-2">
          {GRADES.map((g) => (
            <label key={g} className="flex items-center gap-2 border-rule border-ink px-3 py-2 font-mono text-xs cursor-pointer has-[:checked]:bg-ink has-[:checked]:text-paper">
              <input type="checkbox" name="grades" value={g} className="sr-only" />
              {g}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex flex-col gap-1">
        <Eyebrow>Anything else?</Eyebrow>
        <textarea name="message" rows={4} className={field} />
      </label>
      <label className="flex items-start gap-2 text-sm text-ink-soft">
        <input type="checkbox" name="marketing_consent" className="mt-1" />
        Send me harvest updates and new-lot offers for cafés.
      </label>
      {state.status === "error" && (
        <p className="font-mono text-xs text-rose-700" role="alert">
          {state.message}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-ink self-start">
        {pending ? "Sending…" : "Request wholesale pricing"}
      </button>
    </form>
  )
}
