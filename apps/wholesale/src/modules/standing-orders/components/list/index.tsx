"use client"

import { upcomingRun } from "@/lib/util/standing-order"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import type { StandingOrder } from "@/types/standing-order"
import { useTranslations } from "next-intl"
import { useStandingOrderFormat } from "../shared/use-format"

/** The buyer's standing orders, each linking to its page. */
export default function StandingOrderList({
  orders,
  loadFailed = false,
}: {
  orders: StandingOrder[]
  loadFailed?: boolean
}) {
  const t = useTranslations("StandingOrder.account")

  return (
    <div className="flex w-full flex-col gap-y-4" data-testid="standing-orders-page">
      <div className="flex flex-col gap-y-1">
        <h1 className="font-serif text-storefront-mobile-heading tracking-[-0.02em] text-ink">
          {t("title")}
        </h1>
        <p className="break-words text-storefront-small text-ink-muted">{t("intro")}</p>
      </div>

      {loadFailed ? (
        <p role="alert" className="break-words text-ember" data-testid="standing-orders-load-failed">
          {t("loadFailed")}
        </p>
      ) : orders.length === 0 ? (
        <div className="flex flex-col items-start gap-y-3 border border-mist p-6" data-testid="standing-orders-empty">
          <p className="font-serif text-storefront-card-lg text-ink">{t("emptyTitle")}</p>
          <p className="break-words text-ink-muted">{t("emptyBody")}</p>
          <LocalizedClientLink href="/store" className="btn-ink">
            {t("browse")}
          </LocalizedClientLink>
        </div>
      ) : (
        <ul className="flex flex-col gap-y-3">
          {orders.map((order) => (
            <li key={order.id}>
              <StandingOrderRow order={order} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function StandingOrderRow({ order }: { order: StandingOrder }) {
  const t = useTranslations("StandingOrder.account")
  const format = useStandingOrderFormat()
  const open = order.status === "canceled" ? null : upcomingRun(order)
  const nextShipOn = order.status === "active" ? (open?.ship_on ?? order.next_ship_on) : null
  const total = open?.told_amount ?? null

  return (
    <article
      className="flex min-w-0 flex-col gap-y-3 border border-mist bg-paper p-4 small:flex-row small:items-center small:justify-between small:p-6"
      data-testid="standing-order-row"
    >
      <div className="flex min-w-0 flex-col gap-y-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="break-words font-serif text-storefront-card-lg text-ink">
            {t("cadence", {
              weeks: order.cadence_weeks,
              day: format.day(order.ship_day),
            })}
          </h2>
          <span
            className="border border-mist px-2 py-0.5 text-storefront-small text-ink-soft"
            data-testid="standing-order-status"
          >
            {t(`status.${order.status}`)}
          </span>
        </div>
        <p className="break-words text-ink-muted">
          {nextShipOn
            ? t("nextShip", { date: format.date(nextShipOn) })
            : t("noNextShip")}
        </p>
        {order.status !== "canceled" && (
          <p className="break-words text-ink-muted">
            {total !== null
              ? t("totalTold", { amount: format.money(total, order.currency_code) })
              : t("totalLater")}
          </p>
        )}
        <p className="text-ink-muted">{t("itemCount", { count: order.items.length })}</p>
      </div>
      <LocalizedClientLink
        href={`/account/standing-orders/${order.id}`}
        className="btn-secondary shrink-0"
        aria-label={t("manageLabel", { weeks: order.cadence_weeks })}
        data-testid="standing-order-manage"
      >
        {t("manage")}
      </LocalizedClientLink>
    </article>
  )
}
