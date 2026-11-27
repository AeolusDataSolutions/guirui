"use client"

import { useState, type ChangeEvent, type FormEvent } from "react"
import { returnsPolicy, supportPromise } from "@lib/policies"
import { Eyebrow } from "@modules/common/components/label"
import {
  HELP_PHOTO_TYPES,
  HELP_REASON_LABELS,
  HELP_REASONS,
  MAX_HELP_NOTE_LENGTH,
  MAX_HELP_PHOTOS,
  validateHelpForm,
  validateHelpPhotos,
  type HelpPhotoMeta,
} from "./help-rules"

export type ProblemItem = {
  id: string
  title: string
  variant: string | null
}

type ReportProblemProps = {
  /** Set for signed-in customers. Sent with the session cookie. */
  orderId?: string
  /** Set for guests: the signed help token from the order link. */
  token?: string
  items: ProblemItem[]
}

/** The first row of the policy: damaged, wrong or lost. Quoted, not retyped. */
const problemCase = returnsPolicy.cases.find((c) => c.key === "problem")!

const GENERIC_ERROR =
  "We could not send your report just now. Please try again in a moment."

const photoMeta = (files: FileList | null): HelpPhotoMeta[] =>
  Array.from(files ?? []).map((file) => ({
    name: file.name,
    type: file.type,
    size: file.size,
  }))

const ReportProblem = ({ orderId, token, items }: ReportProblemProps) => {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [clientError, setClientError] = useState<string | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [reference, setReference] = useState<string | null>(null)

  const handlePhotos = (event: ChangeEvent<HTMLInputElement>) => {
    const problem = validateHelpPhotos(photoMeta(event.currentTarget.files))
    setClientError(problem)
  }

  /**
   * Posts to the photo route with fetch rather than a server action, so the
   * form is never reset on error and the customer keeps what they typed.
   */
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const form = event.currentTarget
    const data = new FormData(form)
    const files = data
      .getAll("photos")
      .filter((value): value is File => value instanceof File && value.size > 0)

    const problem = validateHelpForm({
      reason: String(data.get("reason") ?? ""),
      itemIds: data.getAll("item_id").map((value) => String(value)),
      note: String(data.get("note") ?? ""),
      photos: files.map((file) => ({
        name: file.name,
        type: file.type,
        size: file.size,
      })),
    })

    if (problem) {
      setClientError(problem)
      return
    }

    setClientError(null)
    setServerError(null)
    setPending(true)

    try {
      const response = await fetch("/api/order-help", {
        method: "POST",
        body: data,
      })
      const json = (await response.json().catch(() => null)) as
        | { ok?: boolean; reference?: string | null; message?: string }
        | null

      if (!response.ok || !json?.ok) {
        setServerError(json?.message ?? GENERIC_ERROR)
        return
      }

      setReference(json.reference ?? "")
    } catch {
      setServerError(GENERIC_ERROR)
    } finally {
      setPending(false)
    }
  }

  if (reference !== null) {
    return (
      <section className="flex flex-col gap-y-3" data-testid="report-problem">
        <Eyebrow>Help</Eyebrow>
        <p
          role="status"
          className="bg-matcha-pale border border-matcha/30 text-ink p-4 font-sans text-sm leading-relaxed"
          data-testid="report-problem-success"
        >
          Thanks, we have your report
          {reference ? ` (reference ${reference})` : ""}.{" "}
          {supportPromise.responseTime}
        </p>
      </section>
    )
  }

  return (
    <section className="flex flex-col gap-y-3" data-testid="report-problem">
      <Eyebrow>Help</Eyebrow>
      <h2 className="editorial-heading text-2xl">Report a problem</h2>
      <p className="font-sans text-sm text-ink-soft leading-relaxed">
        {problemCase.title}? {problemCase.remedy}
      </p>

      {!open ? (
        <button
          type="button"
          className="btn-outline w-fit mt-1"
          onClick={() => setOpen(true)}
          data-testid="report-problem-button"
        >
          Report a problem
        </button>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-y-5 bg-paper border border-mist p-5 small:p-6"
          data-testid="report-problem-form"
        >
          {token ? <input type="hidden" name="token" value={token} /> : null}
          {!token && orderId ? (
            <input type="hidden" name="order_id" value={orderId} />
          ) : null}

          <fieldset className="flex flex-col gap-y-2">
            <legend className="label-eyebrow mb-2">What went wrong?</legend>
            {HELP_REASONS.map((reason) => (
              <label
                key={reason}
                className="flex items-center gap-x-3 font-sans text-sm text-ink"
              >
                <input
                  type="radio"
                  name="reason"
                  value={reason}
                  required
                  className="accent-matcha"
                  data-testid={`report-reason-${reason}`}
                />
                <span>{HELP_REASON_LABELS[reason]}</span>
              </label>
            ))}
          </fieldset>

          <fieldset className="flex flex-col gap-y-2">
            <legend className="label-eyebrow mb-2">Which items?</legend>
            {items.map((item) => (
              <label
                key={item.id}
                className="flex items-start gap-x-3 font-sans text-sm text-ink"
              >
                <input
                  type="checkbox"
                  name="item_id"
                  value={item.id}
                  className="mt-1 accent-matcha"
                  data-testid="report-item-checkbox"
                />
                <span>
                  {item.title}
                  {item.variant ? `, ${item.variant}` : ""}
                </span>
              </label>
            ))}
          </fieldset>

          <div className="flex flex-col gap-y-2">
            <label htmlFor="report-note" className="label-eyebrow">
              Tell us what happened
            </label>
            <textarea
              id="report-note"
              name="note"
              required
              rows={4}
              maxLength={MAX_HELP_NOTE_LENGTH}
              className="border border-mist-strong bg-paper-light px-3 py-2.5 font-sans text-sm text-ink focus:border-matcha focus:outline-none"
              data-testid="report-note"
            />
          </div>

          <div className="flex flex-col gap-y-2">
            <label htmlFor="report-photos" className="label-eyebrow">
              Photos (optional)
            </label>
            <input
              id="report-photos"
              type="file"
              name="photos"
              multiple
              accept={HELP_PHOTO_TYPES.join(",")}
              onChange={handlePhotos}
              className="font-sans text-sm text-ink-soft"
              data-testid="report-photos"
            />
            <p className="font-sans text-xs text-ink-muted">
              Up to {MAX_HELP_PHOTOS} photos, 4 MB each. JPG, PNG, WebP or HEIC.
            </p>
          </div>

          {clientError ? (
            <p
              role="alert"
              className="bg-ember/10 border border-ember/30 text-ember px-3 py-2.5 font-sans text-sm"
              data-testid="report-problem-error"
            >
              {clientError}
            </p>
          ) : null}
          {serverError ? (
            <p
              role="alert"
              className="bg-ember/10 border border-ember/30 text-ember px-3 py-2.5 font-sans text-sm"
              data-testid="report-problem-server-error"
            >
              {serverError}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={pending}
            className="btn-matcha w-fit"
            data-testid="submit-report-problem"
          >
            {pending ? "Sending…" : "Send report"}
          </button>
        </form>
      )}
    </section>
  )
}

export default ReportProblem
