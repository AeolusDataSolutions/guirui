"use client"

import type { FormState } from "@lib/data/marketing"
import { subscribeNewsletter } from "@lib/newsletter-client"
import { clx } from "@modules/common/components/ui"
import { isPostHogConfigured } from "@modules/layout/components/cookie-notice"
import posthog from "posthog-js"
import { useActionState } from "react"

const initial: FormState = { status: "idle" }

type NewsletterFormProps = {
  source: string
  cta?: string
  tone?: "light" | "dark"
  className?: string
}

export default function NewsletterForm({
  source,
  cta = "Subscribe",
  tone = "light",
  className,
}: NewsletterFormProps) {
  const subscribe = async (previousState: FormState, formData: FormData) => {
    const nextState = await subscribeNewsletter(previousState, formData)
    if (nextState.status === "success" && isPostHogConfigured()) {
      posthog.capture("newsletter_subscription_requested", { source })
    }
    return nextState
  }
  const [state, action, pending] = useActionState(subscribe, initial)

  if (state.status === "success") {
    return (
      <p
        className={clx("text-storefront-small", className)}
        role="status"
        data-testid="newsletter-success"
      >
        If confirmation is needed, check your inbox for a link to subscribe.
      </p>
    )
  }

  const dark = tone === "dark"

  return (
    <form action={action} className={clx("flex flex-col gap-2", className)}>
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
