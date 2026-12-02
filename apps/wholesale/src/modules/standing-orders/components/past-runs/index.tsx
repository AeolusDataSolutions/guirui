"use client"

import { OPEN_RUN_STATUSES, runLabel } from "@/lib/util/standing-order"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import type { StandingOrder } from "@/types/standing-order"
import { useTranslations } from "next-intl"
import Section from "../shared/section"
import { useStandingOrderFormat } from "../shared/use-format"

/** Every shipment that has ended, latest first, each with a link to its order. */
export default function PastRuns({ order }: { order: StandingOrder }) {
  const t = useTranslations("StandingOrder.account")
  const format = useStandingOrderFormat()
  const past = (order.runs ?? [])
    .filter((run) => !OPEN_RUN_STATUSES.includes(run.status))
    .sort((a, b) => b.ship_on.localeCompare(a.ship_on))

  return (
    <Section title={t("history.heading")} testId="standing-order-history">
      {past.length === 0 ? (
        <p className="break-words text-ink-muted">{t("history.empty")}</p>
      ) : (
        <ul className="flex flex-col gap-y-3">
          {past.map((run) => (
            <li
              key={run.id}
              className="flex min-w-0 flex-col gap-y-1 border-b border-mist pb-3 small:flex-row small:items-center small:justify-between"
              data-testid="standing-order-run"
            >
              <div className="min-w-0">
                <p className="break-words text-ink">{format.date(run.ship_on)}</p>
                <p className="break-words text-storefront-small text-ink-muted">
                  {t(`run.${runLabel(run)}`)}
                </p>
              </div>
              {run.order_id && (
                <LocalizedClientLink
                  href={`/account/orders/details/${run.order_id}`}
                  className="shrink-0 text-ink underline underline-offset-2"
                  aria-label={t("history.viewOrderLabel", { date: format.date(run.ship_on) })}
                >
                  {t("history.viewOrder")}
                </LocalizedClientLink>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
