"use client"

import { convertToLocale } from "@/lib/util/money"
import { useFormatter, useLocale, useTranslations } from "next-intl"

export const DAY_KEYS = {
  1: "monday",
  2: "tuesday",
  3: "wednesday",
} as const

/** Dates, money and weekday names in the buyer's language. */
export function useStandingOrderFormat() {
  const format = useFormatter()
  const locale = useLocale()
  const t = useTranslations("StandingOrder")

  return {
    /** A YYYY-MM-DD calendar day. Noon UTC, shown in UTC, so no time zone moves it. */
    date: (day: string) =>
      format.dateTime(new Date(`${day}T12:00:00Z`), {
        dateStyle: "medium",
        timeZone: "UTC",
      }),
    /** Dollars, as the API sends them. */
    money: (amount: number, currencyCode: string) =>
      convertToLocale({ amount, currency_code: currencyCode, locale }),
    day: (day: number) =>
      day in DAY_KEYS ? t(DAY_KEYS[day as keyof typeof DAY_KEYS]) : String(day),
  }
}
