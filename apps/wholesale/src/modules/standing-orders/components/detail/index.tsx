"use client"

import { runStandingOrderAction } from "@/lib/data/standing-orders"
import { attentionOf, canEdit, editTarget } from "@/lib/util/standing-order"
import Button from "@/modules/common/components/button"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import type { CatalogVariant, StandingOrder } from "@/types/standing-order"
import { useTranslations } from "next-intl"
import { useEffect, useMemo, useRef } from "react"
import AddressForm from "../address-form"
import CancelDialog from "../cancel-dialog"
import CardForm from "../card-form"
import EditItems from "../edit-items"
import NextShipment from "../next-shipment"
import PastRuns from "../past-runs"
import Schedule from "../schedule"
import { namesByVariant } from "../shared/line-name"
import Section from "../shared/section"
import StatusMessage from "../shared/status-message"
import { useAct } from "../shared/use-act"
import { useStandingOrderFormat } from "../shared/use-format"

/**
 * One standing order: the next shipment, schedule, items, address and card,
 * pause, resume and cancel, and the shipments that have ended.
 * `enabled` is the site's switch for standing orders: while it is off the
 * order can still be paused and canceled, and nothing else changed.
 */
export default function StandingOrderDetail({
  order,
  catalog,
  today,
  enabled,
}: {
  order: StandingOrder
  /** Null when the catalog could not be read. */
  catalog: CatalogVariant[] | null
  today: string
  enabled: boolean
}) {
  const t = useTranslations("StandingOrder.account")
  const format = useStandingOrderFormat()
  const controls = useAct(t("error"))
  const names = useMemo(() => namesByVariant(catalog ?? []), [catalog])
  const heading = useRef<HTMLHeadingElement>(null)
  const status = useRef(order.status)

  // The cancel button is gone once the order is canceled: keep keyboard focus on the page.
  useEffect(() => {
    if (status.current !== "canceled" && order.status === "canceled") {
      heading.current?.focus()
    }
    status.current = order.status
  }, [order.status])

  const editable = enabled && canEdit(order, today)
  const target = editTarget(order, today)
  const attention = attentionOf(order)
  const adminPaused = order.status === "paused" && order.paused_reason === "admin"
  const itemsKey = JSON.stringify(order.items.map((item) => [item.variant_id, item.quantity]))
  const scheduleKey = `${order.cadence_weeks}-${order.ship_day}`
  const shared = { act: controls.act, busy: controls.busy, status: controls.status }

  return (
    <div className="flex w-full min-w-0 flex-col gap-y-4" data-testid="standing-order-page">
      <LocalizedClientLink
        href="/account/standing-orders"
        className="w-fit text-ink-muted underline underline-offset-2 hover:text-ink"
      >
        {t("back")}
      </LocalizedClientLink>

      <div className="flex flex-col gap-y-1">
        <h1
          ref={heading}
          tabIndex={-1}
          className="break-words font-serif text-storefront-mobile-heading tracking-[-0.02em] text-ink focus:outline-none"
        >
          {t("detailTitle")}
        </h1>
        <p className="break-words text-ink-muted" data-testid="standing-order-summary">
          {t("cadence", { weeks: order.cadence_weeks, day: format.day(order.ship_day) })}
          {" · "}
          <span data-testid="standing-order-status">{t(`status.${order.status}`)}</span>
        </p>
      </div>

      <div className="flex flex-col gap-y-1">
        <StatusMessage scope="manage" status={controls.status} />
      </div>

      {!enabled && order.status !== "canceled" && (
        <p className="break-words border border-mist p-3 text-ink-soft" data-testid="standing-order-switch-off">
          {t("switchOff")}
        </p>
      )}
      {order.status === "canceled" && (
        <p className="break-words border border-mist p-3 text-ink-soft" data-testid="standing-order-canceled">
          {t("canceledNote")}
        </p>
      )}
      {attention && (
        <p className="break-words border border-ember p-3 text-ink" data-testid="standing-order-attention">
          {t(`attention.${attention.key}`, {
            date: attention.shipOn ? format.date(attention.shipOn) : "",
          })}
        </p>
      )}

      {order.status !== "canceled" && (
        <NextShipment order={order} names={names} catalogFailed={catalog === null} today={today} readOnly={!enabled} controls={shared} />
      )}

      <Schedule
        key={scheduleKey}
        order={order}
        target={target}
        editable={editable}
        controls={shared}
      />
      <EditItems
        key={itemsKey}
        order={order}
        catalog={catalog ?? []}
        catalogFailed={catalog === null}
        names={names}
        target={target}
        editable={editable}
        controls={shared}
      />
      <AddressForm order={order} target={target} editable={editable} controls={shared} />
      <CardForm order={order} editable={editable} controls={shared} />

      {order.status !== "canceled" && (
        <Section title={t("manageHeading")} testId="standing-order-manage">
          {order.status === "active" && (
            <div className="flex flex-col items-start gap-y-1">
              <Button
                type="button"
                variant="secondary"
                isLoading={controls.busy === "pause"} disabled={controls.busy !== null}
                onClick={() =>
                  controls.act("manage", () => runStandingOrderAction(order.id, "pause"), t("done.paused"), "pause")
                }
                data-testid="standing-order-pause"
              >
                {t("pause")}
              </Button>
              <p className="break-words text-storefront-small text-ink-muted">{t("pauseNote")}</p>
            </div>
          )}
          {order.status === "paused" && enabled && !adminPaused && (
            <div className="flex flex-col items-start gap-y-1">
              <Button
                type="button"
                isLoading={controls.busy === "resume"} disabled={controls.busy !== null}
                onClick={() =>
                  controls.act("manage", () => runStandingOrderAction(order.id, "resume"), t("done.resumed"), "resume")
                }
                data-testid="standing-order-resume"
              >
                {t("resume")}
              </Button>
              <p className="break-words text-storefront-small text-ink-muted">{t("resumeNote")}</p>
            </div>
          )}
          <div>
            <CancelDialog orderId={order.id} controls={shared} />
          </div>
        </Section>
      )}

      <PastRuns order={order} today={today} />
    </div>
  )
}
