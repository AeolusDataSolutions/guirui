"use client"

import { saveStandingOrderSchedule } from "@/lib/data/standing-orders"
import {
  REPEAT_DAYS,
  REPEAT_WEEKS,
  type EditTarget,
  type RepeatDay,
  type RepeatWeeks,
} from "@/lib/util/standing-order"
import Button from "@/modules/common/components/button"
import NativeSelect from "@/modules/common/components/native-select"
import type { StandingOrder } from "@/types/standing-order"
import { useTranslations } from "next-intl"
import { useId, useState } from "react"
import type { Controls } from "../shared/controls"
import EditNote from "../shared/edit-note"
import Section from "../shared/section"
import StatusMessage from "../shared/status-message"
import { DAY_KEYS } from "../shared/use-format"

/** How often and on which day the standing order ships. */
export default function Schedule({
  order,
  target,
  editable,
  controls,
}: {
  order: StandingOrder
  target: EditTarget | null
  editable: boolean
  controls: Controls
}) {
  const t = useTranslations("StandingOrder")
  const ids = useId()
  const [weeks, setWeeks] = useState(order.cadence_weeks)
  const [day, setDay] = useState(order.ship_day)
  const changed = weeks !== order.cadence_weeks || day !== order.ship_day

  return (
    <Section title={t("account.schedule.heading")} testId="standing-order-schedule">
      <form
        className="flex flex-col gap-y-3"
        onSubmit={(event) => {
          event.preventDefault()
          if (!changed) return
          void controls.act(
            "schedule",
            () => saveStandingOrderSchedule(order.id, { weeks: weeks as RepeatWeeks, day: day as RepeatDay }),
            t("account.done.saved")
          )
        }}
      >
        <div className="flex flex-col gap-y-1">
          <label htmlFor={`${ids}-weeks`} className="text-storefront-small text-ink">
            {t("weeksLabel")}
          </label>
          <NativeSelect
            id={`${ids}-weeks`}
            value={weeks}
            disabled={!editable || controls.busy !== null}
            onChange={(event) => setWeeks(Number(event.target.value))}
            data-testid="standing-order-weeks"
          >
            {REPEAT_WEEKS.map((option) => (
              <option key={option} value={option}>
                {t("weeksOption", { weeks: option })}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-y-1">
          <label htmlFor={`${ids}-day`} className="text-storefront-small text-ink">
            {t("dayLabel")}
          </label>
          <NativeSelect
            id={`${ids}-day`}
            value={day}
            disabled={!editable || controls.busy !== null}
            onChange={(event) => setDay(Number(event.target.value))}
            data-testid="standing-order-day"
          >
            {REPEAT_DAYS.map((option) => (
              <option key={option} value={option}>
                {t(DAY_KEYS[option])}
              </option>
            ))}
          </NativeSelect>
        </div>
        {editable && (
          <>
            <EditNote target={target} />
            <p className="break-words text-storefront-small text-ink-muted">
              {t("account.schedule.note")}
            </p>
            <div>
              <Button
                type="submit"
                disabled={!changed || controls.busy !== null}
                isLoading={controls.busy === "schedule"}
                data-testid="standing-order-schedule-save"
              >
                {t("account.schedule.save")}
              </Button>
            </div>
          </>
        )}
        <StatusMessage scope="schedule" status={controls.status} />
      </form>
    </Section>
  )
}
