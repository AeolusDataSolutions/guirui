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

  const [state, formAction] = useActionState(
    props.mode === "guest" ? guestAction : createReturn,
    initialState
  )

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
      <h2 className="text-base-semi">Start a return</h2>
    </>
  )

  if (win.status === "not_shipped") {
    return (
      <section className="flex flex-col gap-y-3" data-testid="start-return">
        {heading}
        <p className="text-base-regular">
          You can start a return once your order has shipped.
        </p>
      </section>
    )
  }

  if (win.status === "closed") {
    return (
      <section className="flex flex-col gap-y-3" data-testid="start-return">
        {heading}
        <p className="text-base-regular">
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
        <p className="text-base-regular">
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
      <p className="text-base-regular">{returnsPolicy.openedNotReturnable}</p>
      {win.estimated ? (
        <p className="text-base-regular text-ink-muted" data-testid="return-window-estimate">
          We have no delivery date for this order yet, so the return window
          runs from shipment plus 8 days, the longest transit time.
        </p>
      ) : (
        <p className="text-base-regular text-ink-muted">
          Window closes {formatDate(win.deadline)}.
        </p>
      )}

      {!open ? (
        <button
          type="button"
          className="btn-outline w-fit"
          onClick={() => setOpen(true)}
          data-testid="start-return-button"
        >
          Start a return
        </button>
      ) : returnShippingOptionId ? (
        <form
          action={formAction}
          className="flex flex-col gap-y-5 label-box p-5"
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

          <fieldset className="flex flex-col gap-y-2">
            <legend className="text-base-semi mb-2">
              Which items are you returning?
            </legend>
            {returnable.map((item) => {
              const selected = values?.itemIds.includes(item.id) ?? false
              const quantity = values?.quantities[item.id] ?? "1"

              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 text-base-regular"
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
                    <span className="text-ink-muted">Quantity</span>
                    <select
                      name={`quantity_${item.id}`}
                      defaultValue={quantity}
                      className="border-rule border-ink bg-paper px-2 py-1.5"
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

          <p className="text-base-regular" data-testid="return-reason">
            Reason: Unopened, changed my mind
          </p>

          <div className="flex flex-col gap-y-2">
            <label htmlFor="return-note" className="text-base-semi">
              Anything we should know (optional)
            </label>
            <textarea
              id="return-note"
              name="note"
              rows={3}
              maxLength={2000}
              defaultValue={values?.note ?? ""}
              className="border-rule border-ink bg-paper px-3 py-2.5 text-base-regular"
            />
          </div>

          <label className="flex items-start gap-x-3 text-base-regular">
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
            <p className="text-base-regular text-ink-muted">
              Return postage is paid by you. We refund the item price to your
              original payment method once we receive the return.
            </p>
          </div>
        </form>
      ) : (
        <p className="text-base-regular" data-testid="start-return-unavailable">
          We cannot start this return online yet. Email{" "}
          <a className="underline" href={`mailto:${supportEmail}`}>
            {supportEmail}
          </a>{" "}
          with your order number and we will help.
        </p>
      )}

      {open && state.status === "error" && state.message ? (
        <p
          role="alert"
          className="text-base-regular text-rose-600"
          data-testid="start-return-error"
        >
          {state.message}
        </p>
      ) : null}
      {open && state.status === "success" && state.message ? (
        <p
          role="status"
          className="text-base-regular"
          data-testid="start-return-success"
        >
          {state.message}
        </p>
      ) : null}
    </section>
  )
}

export default StartReturn
