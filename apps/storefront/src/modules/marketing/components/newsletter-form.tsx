"use client"

import { FormState, subscribeNewsletter } from "@lib/data/marketing"
import { identify } from "@lib/klaviyo"
import { clx } from "@modules/common/components/ui"
import { useActionState, useEffect } from "react"

const initial: FormState = { status: "idle" }

type NewsletterFormProps = {
  source: string
  /** Extra Klaviyo profile properties, sent as hidden prop_* fields. */
  properties?: Record<string, string>
  cta?: string
  tone?: "light" | "dark"
  className?: string
}

export default function NewsletterForm({
  source,
  properties,
  cta = "Subscribe",
  tone = "light",
  className,
}: NewsletterFormProps) {
  const [state, action, pending] = useActionState(subscribeNewsletter, initial)

  useEffect(() => {
    if (state.status === "success" && state.email) {
      identify({ email: state.email })
    }
  }, [state])

  if (state.status === "success") {
    return (
      <p
        className={clx("text-storefront-small", className)}
        role="status"
        data-testid="newsletter-success"
      >
        Thank you. Check your inbox for a welcome from the mountain.
      </p>
    )
  }

  const dark = tone === "dark"

  return (
    <form action={action} className={clx("flex flex-col gap-2", className)}>
      <input type="hidden" name="source" value={source} />
      {Object.entries(properties ?? {}).map(([key, value]) => (
        <input key={key} type="hidden" name={`prop_${key}`} value={value} />
      ))}
      <div className="flex flex-wrap gap-2">
        <label htmlFor={`newsletter-${source}`} className="sr-only">
          Email address
        </label>
        <input
          id={`newsletter-${source}`}
          type="email"
          name="email"
          required
          autoComplete="email"
          placeholder="Email address"
          className={clx(
            "storefront-field min-w-0 flex-1 px-3 text-base",
            dark
              ? "border-paper/45 bg-transparent text-paper placeholder:text-paper/75"
              : ""
          )}
          data-testid="newsletter-email"
        />
        <button
          type="submit"
          disabled={pending}
          className={dark ? "btn-secondary px-4" : "btn-ink px-4"}
          data-testid="newsletter-submit"
        >
          {pending ? "…" : cta}
        </button>
      </div>
      {state.status === "error" && (
        <p className={dark ? "text-storefront-small text-paper" : "text-storefront-small text-ember"} role="alert">
          {state.message}
        </p>
      )}
      <p className={clx("text-storefront-small", dark ? "text-paper/75" : "text-ink-muted")}>
        Harvest news, brewing notes and first access to small lots. Unsubscribe
        anytime.
      </p>
    </form>
  )
}
