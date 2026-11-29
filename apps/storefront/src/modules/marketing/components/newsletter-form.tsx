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
        className={clx("font-mono text-sm", className)}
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
      <div
        className={clx(
          "flex border transition-colors",
          dark
            ? "border-paper/35 bg-paper/5"
            : "border-mist-strong bg-paper-light"
        )}
      >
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
            "flex-1 min-w-0 bg-transparent px-4 py-3 font-mono text-sm outline-none",
            dark
              ? "placeholder:text-paper/55 text-paper-light"
              : "placeholder:text-ink-muted text-ink"
          )}
          data-testid="newsletter-email"
        />
        <button
          type="submit"
          disabled={pending}
          className={clx(
            "px-5 font-mono text-xs uppercase tracking-label border-l transition-colors disabled:opacity-50",
            dark
              ? "border-paper/35 bg-paper-light text-ink hover:bg-matcha-pale"
              : "border-matcha bg-matcha text-paper-light hover:bg-matcha-dark"
          )}
          data-testid="newsletter-submit"
        >
          {pending ? "…" : cta}
        </button>
      </div>
      {state.status === "error" && (
        <p className="font-mono text-xs text-rose-700" role="alert">
          {state.message}
        </p>
      )}
      <p className={clx("text-xs", dark ? "text-paper/70" : "text-ink-muted")}>
        Harvest news, brewing notes and first access to small lots. Unsubscribe
        anytime.
      </p>
    </form>
  )
}
