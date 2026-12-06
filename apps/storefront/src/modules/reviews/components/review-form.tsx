"use client"

import { useActionState } from "react"
import { submitReview, type ReviewFormState } from "@lib/data/reviews"
import Input from "@modules/common/components/input"
import { clx } from "@modules/common/components/ui"
import { isPostHogConfigured } from "@modules/layout/components/cookie-notice"
import posthog from "posthog-js"
import StarInput from "./star-input"
import { SubmitButton } from "@modules/checkout/components/submit-button"

type ReviewFormProps = {
  /** Review link token. Omit when a signed-in customer posts from their account. */
  token?: string
  orderId?: string
  productId: string
  productTitle: string
  defaultRating?: number
  className?: string
}

const initial: ReviewFormState = { status: "idle" }

const PRIVATE_LABEL =
  "Anything we could do better? (only our team sees this)"
const CONSENT_LABEL =
  "I agree that my review, display name and rating may be published on this site."

/** Review form, used from a review link and from the account order page. */
export default function ReviewForm({
  token,
  orderId,
  productId,
  productTitle,
  defaultRating,
  className,
}: ReviewFormProps) {
  const submit = async (previousState: ReviewFormState, formData: FormData) => {
    const nextState = await submitReview(previousState, formData)
    if (nextState.status === "success" && isPostHogConfigured()) {
      posthog.capture("review_submitted", {
        product_id: productId,
        rating: Number(formData.get("rating")),
      })
    }
    return nextState
  }
  const [state, formAction] = useActionState(submit, initial)

  if (state.status === "success") {
    return (
      <div
        className={clx(
          "border border-mist bg-paper-deep p-6 flex flex-col gap-3",
          className
        )}
        role="status"
        data-testid="review-form-success"
      >
        <p className="editorial-heading text-storefront-mobile-heading">Thank you.</p>
        <p className="font-sans text-sm leading-relaxed text-ink-soft">
          Reviews are checked before they appear on the product page. Every
          genuine review is published, whatever its rating, so we can learn
          from the ones that did not go as hoped.
        </p>
      </div>
    )
  }

  return (
    <form
      action={formAction}
      className={clx("flex flex-col gap-6", className)}
      data-testid="review-form"
      aria-describedby={state.status === "error" ? "review-form-error" : undefined}
    >
      <p className="text-storefront-small text-ink-muted">
        Reviewing {productTitle}
      </p>

      {token && <input type="hidden" name="token" value={token} />}
      {!token && orderId && (
        <input type="hidden" name="order_id" value={orderId} />
      )}
      <input type="hidden" name="product_id" value={productId} />

      <StarInput
        key={state.attempt ?? 0}
        name="rating"
        label="Your rating"
        defaultValue={state.values?.rating ?? defaultRating}
      />

      <Input
        label="Title (optional)"
        name="title"
        defaultValue={state.values?.title ?? ""}
        maxLength={120}
        data-testid="review-title-input"
      />

      <div className="flex flex-col gap-2">
        <label htmlFor="review-body" className="label-eyebrow">
          Your review (optional)
        </label>
        <textarea
          id="review-body"
          name="body"
          rows={5}
          maxLength={4000}
          defaultValue={state.values?.body ?? ""}
          className="storefront-field px-4 py-3 text-storefront-small"
        />
      </div>

      <Input
        label="Display name"
        name="display_name"
        required
        defaultValue={state.values?.display_name ?? ""}
        maxLength={60}
        autoComplete="nickname"
        data-testid="review-display-name-input"
      />

      <div className="flex flex-col gap-2">
        <label htmlFor="review-private" className="label-eyebrow">
          {PRIVATE_LABEL}
        </label>
        <textarea
          id="review-private"
          name="private_feedback"
          rows={3}
          maxLength={2000}
          defaultValue={state.values?.private_feedback ?? ""}
          className="storefront-field px-4 py-3 text-storefront-small"
        />
      </div>

      <div className="flex items-start gap-3">
        <input
          id="review-consent"
          type="checkbox"
          name="publish_consent"
          value="yes"
          required
          className="mt-1 h-5 w-5 accent-ink"
          data-testid="review-consent-checkbox"
        />
        <label
          htmlFor="review-consent"
          className="font-sans text-sm leading-relaxed text-ink-soft"
        >
          {CONSENT_LABEL}
        </label>
      </div>

      {state.status === "error" && state.message && (
        <p
          id="review-form-error"
          role="alert"
          className="bg-ember/10 border border-ember/30 px-4 py-3 font-sans text-sm text-ember"
          data-testid="review-form-error"
        >
          {state.message}
        </p>
      )}

      <SubmitButton className="w-full" data-testid="review-submit">
        Send review
      </SubmitButton>
    </form>
  )
}
