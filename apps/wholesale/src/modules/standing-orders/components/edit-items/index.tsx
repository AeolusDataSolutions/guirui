"use client"

import {
  estimateStandingOrder,
  saveStandingOrderItems,
  type ActionResult,
} from "@/lib/data/standing-orders"
import {
  MAX_QUANTITY,
  MIN_QUANTITY,
  clampQuantity,
  draftChanged,
  draftProblem,
  upcomingRun,
  type DraftLine,
  type EditTarget,
} from "@/lib/util/standing-order"
import Button from "@/modules/common/components/button"
import NativeSelect from "@/modules/common/components/native-select"
import type {
  CatalogVariant,
  StandingOrder,
  StandingOrderEstimate,
} from "@/types/standing-order"
import { useTranslations } from "next-intl"
import { useEffect, useId, useMemo, useRef, useState } from "react"
import type { Controls } from "../shared/controls"
import EditNote from "../shared/edit-note"
import Section from "../shared/section"
import StatusMessage from "../shared/status-message"
import { useStandingOrderFormat } from "../shared/use-format"

/** A line while the buyer types: the quantity is text until it is a valid number. */
type Line = { variant_id: string; quantity: string }

const ESTIMATE_DELAY_MS = 350

const signature = (lines: readonly DraftLine[]): string =>
  JSON.stringify(
    [...lines]
      .sort((a, b) => a.variant_id.localeCompare(b.variant_id))
      .map(({ variant_id, quantity }) => [variant_id, quantity])
  )

/** Lines whose quantity is valid, as the backend takes them. Null when one is not. */
const parsed = (lines: readonly Line[]): DraftLine[] | null => {
  const valid = lines.map((line) => ({
    variant_id: line.variant_id,
    quantity: clampQuantity(line.quantity),
  }))
  return valid.every((line) => line.quantity !== null) ? (valid as DraftLine[]) : null
}

/**
 * The items of the standing order: quantity, remove and add. A change is
 * priced by the backend first, and saved only once that estimate is for
 * exactly the lines on the screen.
 */
export default function EditItems({
  order,
  catalog,
  catalogFailed,
  names,
  target,
  editable: canEditOrder,
  controls,
}: {
  order: StandingOrder
  catalog: readonly CatalogVariant[]
  /** The catalog could not be read: lines cannot be named or added to, so none is changed. */
  catalogFailed: boolean
  names: ReadonlyMap<string, string>
  target: EditTarget | null
  editable: boolean
  controls: Controls
}) {
  const t = useTranslations("StandingOrder.account")
  const format = useStandingOrderFormat()
  const ids = useId()
  const editable = canEditOrder && !catalogFailed
  const initial = useMemo(
    () => order.items.map((item) => ({ variant_id: item.variant_id, quantity: String(item.quantity) })),
    [order.items]
  )
  const [lines, setLines] = useState<Line[]>(initial)
  const [toAdd, setToAdd] = useState("")
  const [estimate, setEstimate] = useState<{
    key: string
    result: ActionResult<StandingOrderEstimate>
  } | null>(null)
  const latest = useRef(0)
  /** Bumped to price the same lines again, after a save the backend refused. */
  const [round, setRound] = useState(0)

  const draft = parsed(lines)
  const problem = draft ? draftProblem(draft) : "quantity"
  const saved: DraftLine[] = order.items.map(({ variant_id, quantity }) => ({ variant_id, quantity }))
  const changed = draft ? draftChanged(saved, draft) : true
  const key = draft ? signature(draft) : null
  const needsEstimate = editable && draft !== null && problem === null && changed
  const fresh = estimate !== null && estimate.key === key ? estimate.result : null

  useEffect(() => {
    if (!needsEstimate || !draft || key === null) return
    const call = ++latest.current
    const timer = setTimeout(() => {
      estimateStandingOrder(order.id, draft)
        .catch((): ActionResult<StandingOrderEstimate> => ({ ok: false, message: null }))
        .then((result) => {
          if (call === latest.current) setEstimate({ key, result })
        })
    }, ESTIMATE_DELAY_MS)
    return () => clearTimeout(timer)
    // `draft` is rebuilt every render; `key` says when its content changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsEstimate, key, order.id, round])

  const estimating = needsEstimate && fresh === null
  const estimateOk = fresh?.ok ? fresh.data : null
  const prices = new Map(
    (estimateOk?.items ?? upcomingRun(order)?.told_lines ?? []).map((line) => [line.variant_id, line.unit])
  )
  const sampleIds = new Set(catalog.filter((variant) => variant.sample).map((variant) => variant.variant_id))
  const nameOf = (variantId: string) =>
    names.get(variantId) ?? t(catalogFailed ? "items.unnamed" : "items.unknown")

  const addable = catalog.filter(
    (variant) => !variant.sample && !lines.some((line) => line.variant_id === variant.variant_id)
  )

  const setQuantity = (variantId: string, quantity: string) =>
    setLines((current) =>
      current.map((line) => (line.variant_id === variantId ? { ...line, quantity } : line))
    )

  const add = () => {
    if (!toAdd) return
    setLines((current) => [...current, { variant_id: toAdd, quantity: "1" }])
    setToAdd("")
  }

  const canSave =
    editable && draft !== null && problem === null && changed && estimateOk !== null && controls.busy === null

  return (
    <Section title={t("items.heading")} testId="standing-order-items">
      {catalogFailed && (
        <p role="alert" className="break-words text-ember" data-testid="standing-order-catalog-failed">
          {t("items.catalogFailed")}
        </p>
      )}
      <ul className="flex flex-col gap-y-3">
        {lines.map((line) => {
          const name = nameOf(line.variant_id)
          const unit = prices.get(line.variant_id)
          const inputId = `${ids}-${line.variant_id}`
          return (
            <li
              key={line.variant_id}
              className="flex min-w-0 flex-col gap-y-2 border-b border-mist pb-3 small:flex-row small:items-center small:justify-between"
              data-testid="standing-order-line"
            >
              <div className="min-w-0">
                <p className="break-words text-ink">{name}</p>
                {unit !== undefined && !sampleIds.has(line.variant_id) && (
                  <p className="break-words text-storefront-small text-ink-muted">
                    {t("items.unit", { amount: format.money(unit, order.currency_code) })}
                  </p>
                )}
              </div>
              {editable ? (
                <div className="flex items-center gap-x-2">
                  <label htmlFor={inputId} className="sr-only">
                    {t("items.quantity", { name })}
                  </label>
                  <input
                    id={inputId}
                    type="number"
                    inputMode="numeric"
                    min={MIN_QUANTITY}
                    max={MAX_QUANTITY}
                    step={1}
                    value={line.quantity}
                    disabled={controls.busy !== null}
                    aria-invalid={clampQuantity(line.quantity) === null}
                    onChange={(event) => setQuantity(line.variant_id, event.target.value)}
                    className="storefront-field w-24 px-3"
                    data-testid="standing-order-quantity"
                  />
                  <Button
                    type="button"
                    variant="transparent"
                    disabled={controls.busy !== null}
                    onClick={() =>
                      setLines((current) => current.filter((one) => one.variant_id !== line.variant_id))
                    }
                    aria-label={t("items.remove", { name })}
                    data-testid="standing-order-remove"
                  >
                    ×
                  </Button>
                </div>
              ) : (
                <span className="shrink-0">× {line.quantity}</span>
              )}
            </li>
          )
        })}
      </ul>

      {editable && (
        <>
          {addable.length > 0 && (
            <div className="flex flex-col gap-y-1">
              <label htmlFor={`${ids}-add`} className="text-storefront-small text-ink">
                {t("items.add")}
              </label>
              <div className="flex min-w-0 gap-x-2">
                <NativeSelect
                  id={`${ids}-add`}
                  className="min-w-0 flex-1"
                  placeholder={t("items.addPlaceholder")}
                  value={toAdd}
                  disabled={controls.busy !== null}
                  onChange={(event) => setToAdd(event.target.value)}
                  data-testid="standing-order-add-select"
                >
                  {addable.map((variant) => (
                    <option key={variant.variant_id} value={variant.variant_id}>
                      {variant.label}
                    </option>
                  ))}
                </NativeSelect>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!toAdd || controls.busy !== null}
                  onClick={add}
                  data-testid="standing-order-add"
                >
                  {t("items.addButton")}
                </Button>
              </div>
            </div>
          )}

          {problem !== null && changed && (
            <p className="break-words text-storefront-small text-ember" data-testid="standing-order-items-problem">
              {t(`items.problem.${problem}`)}
            </p>
          )}

          <div aria-live="polite" className="min-w-0" data-testid="standing-order-estimate">
            {estimating && (
              <p className="break-words text-ink-muted">{t("items.estimating")}</p>
            )}
            {estimateOk && (
              <p className="break-words text-ink">
                {t("items.estimate", {
                  amount: format.money(estimateOk.total, order.currency_code),
                })}{" "}
                <span className="text-storefront-small text-ink-muted">
                  {estimateOk.tax_included === true
                    ? t("items.taxIncluded")
                    : estimateOk.tax_included === false
                      ? t("items.taxExcluded")
                      : null}
                </span>
              </p>
            )}
            {fresh && !fresh.ok && (
              <p role="alert" className="break-words text-ember">
                {fresh.message ?? t("items.estimateFailed")}
              </p>
            )}
          </div>

          <EditNote target={target} />

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              isLoading={controls.busy === "items"}
              disabled={!canSave}
              onClick={() => {
                if (!draft || !estimateOk) return
                void controls
                  .act(
                    "items",
                    () => saveStandingOrderItems(order.id, draft, estimateOk.total),
                    t("done.saved")
                  )
                  .then((ok) => {
                    setEstimate(null)
                    // A refused save (the total rose, say) shows the new total to review.
                    if (!ok) setRound((count) => count + 1)
                  })
              }}
              data-testid="standing-order-items-save"
            >
              {t("items.save")}
            </Button>
            {changed && (
              <Button
                type="button"
                variant="secondary"
                disabled={controls.busy !== null}
                onClick={() => setLines(initial)}
                data-testid="standing-order-items-discard"
              >
                {t("items.discard")}
              </Button>
            )}
          </div>
        </>
      )}
      <StatusMessage scope="items" status={controls.status} />
    </Section>
  )
}
