"use client"

import { runStandingOrderAction } from "@/lib/data/standing-orders"
import { canSkip, retryNote, runDates, runLabel, upcomingRun } from "@/lib/util/standing-order"
import Button from "@/modules/common/components/button"
import type { StandingOrder } from "@/types/standing-order"
import { useTranslations } from "next-intl"
import type { Controls } from "../shared/controls"
import Section from "../shared/section"
import StatusMessage from "../shared/status-message"
import { useStandingOrderFormat } from "../shared/use-format"

/**
 * The shipment that comes next: its date, items and total, and whether the
 * buyer was told the total. Not shown for a canceled order, which says so once
 * at the top of the page.
 */
export default function NextShipment({
  order,
  names,
  catalogFailed,
  today,
  readOnly,
  controls,
}: {
  order: StandingOrder
  names: ReadonlyMap<string, string>
  catalogFailed: boolean
  today: string
  readOnly: boolean
  controls: Controls
}) {
  const t = useTranslations("StandingOrder.account")
  const format = useStandingOrderFormat()
  const run = order.status === "active" ? upcomingRun(order) : null
  const nameOf = (variantId: string) =>
    names.get(variantId) ?? t(catalogFailed ? "items.unnamed" : "items.unknown")

  const lines = run?.told_lines ?? order.items
  const told = run?.told_amount ?? null
  const label = run ? runLabel(run) : null

  return (
    <Section title={t("next.heading")} testId="standing-order-next">
      {order.status === "paused" ? (
        <p className="break-words text-ink-muted">{t("next.paused")}</p>
      ) : !run ? (
        <p className="break-words text-ink-muted">{t("next.none")}</p>
      ) : (
        <>
          <p className="break-words font-serif text-storefront-card-lg text-ink" data-testid="standing-order-next-date">
            {t("next.ships", { date: format.date(runDates(run).shipOn) })}
          </p>
          <p className="break-words text-ink-muted">
            {t("next.charged", { date: format.date(runDates(run).chargeOn) })}
          </p>
          {label === "charging" && (
            <p className="break-words text-ink-muted">{t("next.charging")}</p>
          )}
          {retryNote(run) === "declined" && run.retry_on && (
            <p className="break-words text-ink-muted">
              {t("next.retry", { date: format.date(run.retry_on) })}
            </p>
          )}
          <ul className="flex flex-col gap-y-1">
            {lines.map((line) => (
              <li key={line.variant_id} className="flex min-w-0 justify-between gap-x-3">
                <span className="min-w-0 break-words">{nameOf(line.variant_id)}</span>
                <span className="shrink-0">× {line.quantity}</span>
              </li>
            ))}
          </ul>
          <p className="break-words text-ink" data-testid="standing-order-next-total">
            {told !== null
              ? t("next.total", { amount: format.money(told, order.currency_code) })
              : t("totalLater")}
          </p>
          <p className="break-words text-storefront-small text-ink-muted" data-testid="standing-order-reminded">
            {told !== null ? t("next.told") : t("next.notTold")}
          </p>
          {!readOnly && canSkip(order, today) && (
            <div className="flex flex-col items-start gap-y-1">
              <Button
                type="button"
                variant="secondary"
                isLoading={controls.busy === "next"} disabled={controls.busy !== null}
                onClick={() =>
                  controls.act(
                    "next",
                    () => runStandingOrderAction(order.id, "skip"),
                    t("done.skipped")
                  )
                }
                data-testid="standing-order-skip"
              >
                {t("next.skip")}
              </Button>
              <p className="break-words text-storefront-small text-ink-muted">{t("next.skipNote")}</p>
            </div>
          )}
        </>
      )}
      <StatusMessage scope="next" status={controls.status} />
    </Section>
  )
}
