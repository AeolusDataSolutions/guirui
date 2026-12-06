"use client"

import { useActionState, useEffect, useState } from "react"
import {
  createGuestReturn,
  createReturn,
  listReturnReasons,
  type ReturnFormState,
  type ReturnReason,
} from "@lib/data/returns"
import { returnsPolicy, supportEmail } from "@lib/policies"
import { Eyebrow } from "@modules/common/components/label"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import { isPostHogConfigured } from "@modules/layout/components/cookie-notice"
import posthog from "posthog-js"
import { returnWindow, type ReturnFulfillment } from "./return-rules"

/** One line the customer can still return. `returnable` is the count left. */
export type StartReturnItem = {
  id: string
  title: string
  variant: string | null
  returnable: number
}

type StartReturnProps = {
  items: StartReturnItem[]
  fulfillments: ReturnFulfillment[] | null | undefined
  /** The "Return by mail" shipping option. Null means online returns are unavailable. */
  returnShippingOptionId: string | null
} & (
  | { mode: "guest"; token: string }
  | { mode: "account"; orderId: string }
)

const initialState: ReturnFormState = { status: "idle" }

/** The only reason offered here. Damaged, wrong or lost items go through "Report a problem". */
const UNOPENED_REASON_VALUE = "unopened"

const formatDate = (date: Date) =>
  date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  })

const StartReturn = (props: StartReturnProps) => {
  const { items, fulfillments, returnShippingOptionId } = props
  const [open, setOpen] = useState(false)
  const [reasons, setReasons] = useState<ReturnReason[] | null>(null)

  const guestToken = props.mode === "guest" ? props.token : null
  const guestAction = async (_prev: ReturnFormState, formData: FormData) =>
    createGuestReturn(guestToken ?? "", formData)

  const submitReturn = async (
    previousState: ReturnFormState,
    formData: FormData
  ) => {
    const action = props.mode === "guest" ? guestAction : createReturn
    const nextState = await action(previousState, formData)
    if (nextState.status === "success" && isPostHogConfigured()) {
      posthog.capture("return_requested", {
        item_count: formData.getAll("item_id").length,
        customer_type: props.mode,
      })
    }
    return nextState
  }

  const [state, formAction] = useActionState(submitReturn, initialState)

  const win = returnWindow(fulfillments)
  const returnable = items.filter((item) => item.returnable > 0)
  const unopenedReasonId =
    (reasons ?? []).find((reason) => reason.value === UNOPENED_REASON_VALUE)
      ?.id ?? ""

  useEffect(() => {
    if (open && reasons === null && props.mode === "account") {
      listReturnReasons().then(setReasons)
    }
  }, [open, reasons, props.mode])

  const heading = (
    <>
      <Eyebrow>Returns</Eyebrow>
      <h2 className="editorial-heading text-storefront-mobile-heading">Start a return</h2>
    </>
  )

  if (win.status === "not_shipped") {
    return (
      <section className="flex flex-col gap-y-3" data-testid="start-return">
        {heading}
        <p className="font-sans text-sm text-ink-soft">
          You can start a return once your order has shipped.
        </p>
      </section>
    )
  }

  if (win.status === "closed") {
    return (
      <section className="flex flex-col gap-y-3" data-testid="start-return">
        {heading}
        <p className="font-sans text-sm text-ink-soft leading-relaxed">
          The return window for this order has closed. Opened tea can&apos;t be
          returned. Something wrong with your order? Use &ldquo;Report a
          problem&rdquo; instead.
        </p>
      </section>
    )
  }

  if (returnable.length === 0) {
    return (
      <section className="flex flex-col gap-y-3" data-testid="start-return">
        {heading}
        <p className="font-sans text-sm text-ink-soft">
          Every item in this order has already been returned or has a return
          open.
        </p>
      </section>
    )
  }

  const values = state.values

  return (
    <section className="flex flex-col gap-y-3" data-testid="start-return">
      {heading}
      <p className="font-sans text-sm text-ink-soft leading-relaxed">
        {returnsPolicy.openedNotReturnable}
      </p>
      {win.estimated ? (
        <p
          className="font-sans text-xs text-ink-muted leading-relaxed"
          data-testid="return-window-estimate"
        >
          We have no delivery date for this order yet, so the return window
          runs from shipment plus 8 days, the longest transit time.
        </p>
      ) : (
        <p className="label-eyebrow">
          Window closes {formatDate(win.deadline)}.
        </p>
      )}

      {!open ? (
        <button
          type="button"
          className="btn-secondary w-fit mt-1"
          onClick={() => setOpen(true)}
          data-testid="start-return-button"
        >
          Start a return
        </button>
      ) : returnShippingOptionId ? (
        <form
          action={formAction}
          className="flex flex-col gap-y-5 bg-paper-deep p-5 small:p-6"
          data-testid="start-return-form"
        >
          {props.mode === "account" ? (
            <>
              <input type="hidden" name="order_id" value={props.orderId} />
              <input
                type="hidden"
                name="return_shipping_option_id"
                value={returnShippingOptionId}
              />
              <input type="hidden" name="reason_id" value={unopenedReasonId} />
            </>
          ) : null}

          <fieldset className="flex flex-col gap-y-2.5">
            <legend className="label-eyebrow mb-2">
              Which items are you returning?
            </legend>
            {returnable.map((item) => {
              const selected = values?.itemIds.includes(item.id) ?? false
              const quantity = values?.quantities[item.id] ?? "1"

              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 font-sans text-sm text-ink"
                >
                  <label className="flex items-start gap-x-3">
                    <input
                      type="checkbox"
                      name="item_id"
                      value={item.id}
                      defaultChecked={selected}
                      className="mt-1 accent-ink"
                      data-testid="return-item-checkbox"
                    />
                    <span>
                      {item.title}
                      {item.variant ? `, ${item.variant}` : ""}
                    </span>
                  </label>
                  <label className="flex items-center gap-x-2">
                    <span className="label-eyebrow">
                      Quantity
                    </span>
                    <select
                      name={`quantity_${item.id}`}
                      defaultValue={quantity}
                      className="storefront-field px-2.5 text-base"
                      data-testid="return-quantity"
                    >
                      {Array.from({ length: item.returnable }, (_, index) => (
                        <option key={index + 1} value={String(index + 1)}>
                          {index + 1}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )
            })}
          </fieldset>

          <p className="font-sans text-sm text-ink-soft" data-testid="return-reason">
            Reason: Unopened, changed my mind
          </p>

          <div className="flex flex-col gap-y-2">
            <label htmlFor="return-note" className="label-eyebrow">
              Anything we should know (optional)
            </label>
            <textarea
              id="return-note"
              name="note"
              rows={3}
              maxLength={2000}
              defaultValue={values?.note ?? ""}
              className="storefront-field px-3 py-2.5 text-base"
            />
          </div>

          <label className="flex items-start gap-x-3 font-sans text-sm text-ink">
            <input
              type="checkbox"
              name="unopened_confirm"
              required
              className="mt-1 accent-ink"
              data-testid="return-unopened-confirm"
            />
            <span>
              These items are unopened and in their original packaging.
            </span>
          </label>

          <div className="flex flex-col gap-y-3">
            <SubmitButton data-testid="submit-return-button">
              Send return request
            </SubmitButton>
            <p className="font-sans text-xs text-ink-muted leading-relaxed">
              Return postage is paid by you. We refund the item price to your
              original payment method once we receive the return.
            </p>
          </div>
        </form>
      ) : (
        <p
          className="font-sans text-sm text-ink-soft leading-relaxed"
          data-testid="start-return-unavailable"
        >
          We cannot start this return online yet. Email{" "}
          <a
            className="underline underline-offset-4 text-ink hover:text-matcha transition-colors"
            href={`mailto:${supportEmail}`}
          >
            {supportEmail}
          </a>{" "}
          with your order number and we will help.
        </p>
      )}

      {open && state.status === "error" && state.message ? (
        <p
          role="alert"
          className="bg-ember/10 border border-ember/30 text-ember px-3 py-2.5 font-sans text-sm"
          data-testid="start-return-error"
        >
          {state.message}
        </p>
      ) : null}
      {open && state.status === "success" && state.message ? (
        <p
          role="status"
          className="bg-paper-deep text-ink px-4 py-3 font-sans text-sm"
          data-testid="start-return-success"
        >
          {state.message}
        </p>
      ) : null}
    </section>
  )
}

export default StartReturn
