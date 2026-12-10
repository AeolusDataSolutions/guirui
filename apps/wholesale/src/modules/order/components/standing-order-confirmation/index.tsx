import { findStandingOrderForOrder } from "@/lib/data/standing-orders"
import { confirmationNextShipOn } from "@/lib/util/standing-order"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { getFormatter, getTranslations } from "next-intl/server"

const DAY_KEYS = {
  1: "monday",
  2: "tuesday",
  3: "wednesday",
} as const

type StandingOrderConfirmationProps = {
  orderId: string
  waitForCreation?: boolean
}

/**
 * Shown on the wholesale confirmation page when the order created a standing
 * order. Looks up the real standing order by `source_order_id` rather than
 * assuming creation succeeded.
 */
export default async function StandingOrderConfirmation({
  orderId,
  waitForCreation = false,
}: StandingOrderConfirmationProps) {
  const standingOrder = await findStandingOrderForOrder(orderId, {
    waitForCreation,
  })
  if (!standingOrder) {
    return null
  }

  const [t, format] = await Promise.all([
    getTranslations("StandingOrder"),
    getFormatter(),
  ])

  const dayKey =
    standingOrder.ship_day in DAY_KEYS
      ? DAY_KEYS[standingOrder.ship_day as keyof typeof DAY_KEYS]
      : null
  const dayName = dayKey ? t(dayKey) : String(standingOrder.ship_day)
  const cadence = t("account.cadence", {
    weeks: standingOrder.cadence_weeks,
    day: dayName,
  })
  const nextShipOn = confirmationNextShipOn(standingOrder)
  const nextShipDate = nextShipOn
    ? format.dateTime(new Date(`${nextShipOn}T12:00:00Z`), {
        dateStyle: "medium",
        timeZone: "UTC",
      })
    : null

  return (
    <section
      className="flex flex-col gap-3 bg-paper-deep p-5 small:p-6 text-ink"
      data-testid="standing-order-confirmation"
    >
      <p className="font-serif text-storefront-card-lg text-ink">
        {t("confirmation.heading")}
      </p>
      <p className="text-storefront-small text-ink leading-relaxed">
        {cadence}
        {nextShipDate
          ? ` · ${t("confirmation.nextShip", { date: nextShipDate })}`
          : ""}
      </p>
      <p className="text-storefront-small text-ink-soft leading-relaxed">
        {t("confirmation.note")}
      </p>
      <LocalizedClientLink
        href={`/account/standing-orders/${standingOrder.id}`}
        className="btn-ink w-fit"
        data-testid="manage-standing-order-link"
      >
        {t("confirmation.manage")}
      </LocalizedClientLink>
    </section>
  )
}
