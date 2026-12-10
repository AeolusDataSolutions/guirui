"use client"

import { saveRepeatChoice } from "@/lib/data/standing-orders"
import {
  REPEAT_DAYS,
  REPEAT_WEEKS,
  hasSampleLine,
  metadataToChoice,
  nextDates,
  planSave,
  repeatFormState,
  todayInLosAngeles,
  type RepeatChoice,
  type RepeatFormState,
  type RepeatDay,
  type RepeatWeeks,
} from "@/lib/util/standing-order"
import NativeSelect from "@/modules/common/components/native-select"
import type { B2BCart } from "@/types"
import { useFormatter, useTranslations } from "next-intl"
import { useEffect, useId, useRef, useState, useTransition } from "react"

const DAY_KEYS = { 1: "monday", 2: "tuesday", 3: "wednesday" } as const

const checkboxClass =
  "mt-0.5 size-5 shrink-0 cursor-pointer accent-matcha disabled:cursor-not-allowed"

/**
 * "Repeat this order" on the cart. The choice is saved on the cart only while
 * the buyer has both ticked the box and agreed to the terms, so an order is
 * never set to repeat without that agreement.
 */
export default function RepeatOrder({ cart }: { cart: B2BCart }) {
  const t = useTranslations("StandingOrder")
  const format = useFormatter()
  const ids = useId()
  const termsId = `${ids}-terms`
  const hintId = `${ids}-hint`

  const saved = metadataToChoice(cart.metadata)
  const savedKey = saved ? `${saved.weeks}:${saved.day}` : ""
  const initial = repeatFormState(saved)
  const [repeat, setRepeat] = useState(initial.repeat)
  const [weeks, setWeeks] = useState<RepeatWeeks>(initial.weeks)
  const [day, setDay] = useState<RepeatDay>(initial.day)
  const [agreed, setAgreed] = useState(initial.agreed)
  const [error, setError] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const [today] = useState(() => todayInLosAngeles())
  // The last value sent to the cart. The cart prop lags a quick tick then
  // untick, so the decision to send a removal is made from this instead.
  const lastSent = useRef<RepeatChoice | null>(saved)

  const apply = (form: RepeatFormState) => {
    setRepeat(form.repeat)
    setWeeks(form.weeks)
    setDay(form.day)
    setAgreed(form.agreed)
  }

  useEffect(() => {
    const sentKey = lastSent.current
      ? `${lastSent.current.weeks}:${lastSent.current.day}`
      : ""
    if (savedKey !== sentKey) {
      const nextChoice = metadataToChoice(cart.metadata)
      lastSent.current = nextChoice
      apply(repeatFormState(nextChoice))
    }
  }, [savedKey, cart.metadata])

  const choice: RepeatChoice = { weeks, day }
  const dayName = t(DAY_KEYS[day])
  const dates = nextDates(choice, today, 3).map((date) =>
    format.dateTime(new Date(`${date}T12:00:00Z`), {
      dateStyle: "medium",
      timeZone: "UTC",
    })
  )

  /** Saves the cart's choice when it should change: stored only with the agreement. */
  const update = (next: RepeatFormState) => {
    apply(next)
    setError(null)

    const { send, wanted } = planSave(lastSent.current, next)
    if (!send) {
      return
    }

    const previous = lastSent.current
    lastSent.current = wanted
    startTransition(async () => {
      try {
        await saveRepeatChoice(wanted)
      } catch {
        lastSent.current = previous
        apply(repeatFormState(previous))
        setError(t("saveFailed"))
      }
    })
  }

  const current = { repeat, weeks, day, agreed }

  return (
    <section className="flex flex-col gap-y-3" data-testid="repeat-order">
      <label className="flex min-h-11 cursor-pointer items-start gap-x-3 text-ink">
        <input
          type="checkbox"
          className={checkboxClass}
          checked={repeat}
          onChange={(event) =>
            update({
              ...current,
              repeat: event.target.checked,
              agreed: event.target.checked ? agreed : false,
            })
          }
          data-testid="repeat-order-checkbox"
        />
        <span className="min-w-0 break-words">{t("repeat")}</span>
      </label>
      {hasSampleLine(cart) && (
        <p
          className="text-storefront-small text-ink-muted"
          data-testid="repeat-order-sample-note"
        >
          {t("sampleNote")}
        </p>
      )}
      {repeat && (
        <div className="flex flex-col gap-y-3 border-l-2 border-ink pl-3">
          <div className="flex flex-col gap-y-1">
            <label
              htmlFor={`${ids}-weeks`}
              className="text-storefront-small text-ink"
            >
              {t("weeksLabel")}
            </label>
            <NativeSelect
              id={`${ids}-weeks`}
              value={weeks}
              onChange={(event) =>
                update({
                  ...current,
                  weeks: Number(event.target.value) as RepeatWeeks,
                })
              }
              data-testid="repeat-order-weeks"
            >
              {REPEAT_WEEKS.map((option) => (
                <option key={option} value={option}>
                  {t("weeksOption", { weeks: option })}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-y-1">
            <label
              htmlFor={`${ids}-day`}
              className="text-storefront-small text-ink"
            >
              {t("dayLabel")}
            </label>
            <NativeSelect
              id={`${ids}-day`}
              value={day}
              onChange={(event) =>
                update({
                  ...current,
                  day: Number(event.target.value) as RepeatDay,
                })
              }
              data-testid="repeat-order-day"
            >
              {REPEAT_DAYS.map((option) => (
                <option key={option} value={option}>
                  {t(DAY_KEYS[option])}
                </option>
              ))}
            </NativeSelect>
          </div>
          <p
            id={termsId}
            className="break-words text-storefront-small text-ink-soft"
            data-testid="repeat-order-terms"
          >
            {t("terms", { weeks, day: dayName })}
          </p>
          <label className="flex min-h-11 cursor-pointer items-start gap-x-3 text-storefront-small text-ink">
            <input
              type="checkbox"
              className={checkboxClass}
              checked={agreed}
              aria-describedby={agreed ? termsId : `${termsId} ${hintId}`}
              onChange={(event) =>
                update({ ...current, agreed: event.target.checked })
              }
              data-testid="repeat-order-consent"
            />
            <span className="min-w-0 break-words">{t("consent")}</span>
          </label>
          {!agreed && (
            <p
              id={hintId}
              className="break-words text-storefront-small text-ink-muted"
              data-testid="repeat-order-consent-needed"
            >
              {t("consentNeeded")}
            </p>
          )}
          <div
            className="text-storefront-small text-ink-muted"
            data-testid="repeat-order-dates"
          >
            <p>{t("shipDates")}</p>
            <ul>
              {dates.map((date) => (
                <li key={date}>{date}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
      {error && (
        <p
          className="break-words text-storefront-small text-ink"
          role="alert"
          data-testid="repeat-order-error"
        >
          {error}
        </p>
      )}
    </section>
  )
}
