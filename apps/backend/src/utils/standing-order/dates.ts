/**
 * Calendar-date arithmetic for standing orders. Dates are YYYY-MM-DD strings
 * and every calculation runs on UTC midnight, so clock changes never shift a
 * day. Only `todayIn` looks at a time zone.
 */

export type ShipDay = 1 | 2 | 3
export type CadenceWeeks = 2 | 4 | 6 | 8

export const CADENCES: readonly CadenceWeeks[] = [2, 4, 6, 8]
export const SHIP_DAYS: readonly ShipDay[] = [1, 2, 3]

const DEFAULT_TIME_ZONE = "America/Los_Angeles"
const DAY_MS = 24 * 60 * 60 * 1000
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
/** Fewest days between the day someone resumes and the first shipment. */
const RESUME_NOTICE_DAYS = 5
/** Fewest days between today and a charge, so a reminder can still go out. */
const CHARGE_NOTICE_DAYS = 4

const toUtc = (date: string): Date => {
  const parsed = new Date(`${date}T00:00:00Z`)
  if (
    typeof date !== "string" ||
    !DATE_PATTERN.test(date) ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new Error(`Invalid date "${String(date)}", expected a real YYYY-MM-DD`)
  }
  return parsed
}

const fromUtc = (date: Date): string => date.toISOString().slice(0, 10)

/** Adds whole calendar days, which may be negative. */
export const addDays = (date: string, days: number): string => {
  if (!Number.isInteger(days)) {
    throw new Error(`Invalid days "${String(days)}", expected a whole number`)
  }
  return fromUtc(new Date(toUtc(date).getTime() + days * DAY_MS))
}

/**
 * Adds whole calendar months. A day the target month lacks becomes that
 * month's last day, so 31 August plus six months is 28 February.
 */
export const addMonths = (date: string, months: number): string => {
  if (!Number.isInteger(months)) {
    throw new Error(`Invalid months "${String(months)}", expected a whole number`)
  }
  const start = toUtc(date)
  const target = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months, 1),
  )
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate()
  target.setUTCDate(Math.min(start.getUTCDate(), lastDay))
  return fromUtc(target)
}

/** Whole days from one date to another, negative when `to` is earlier. */
export const daysBetween = (from: string, to: string): number =>
  Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / DAY_MS)

/** The calendar day it is at `now` in a time zone, Los Angeles by default. */
export const todayIn = (now: Date, timeZone: string = DEFAULT_TIME_ZONE): string =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now)

/** Day of the week with Monday as 1 and Sunday as 7. */
const isoWeekday = (date: string): number => toUtc(date).getUTCDay() || 7

/** The chosen weekday (Monday is 1) in the ISO week that contains `date`. */
const weekdayOfWeek = (date: string, day: ShipDay): string =>
  addDays(date, day - isoWeekday(date))

/** First shipment: the ship day in the week that is `weeks` after the order. */
export const firstShipOn = (orderedOn: string, weeks: CadenceWeeks, day: ShipDay): string =>
  weekdayOfWeek(addDays(orderedOn, weeks * 7), day)

/** The shipment after `shipOn`, a whole number of weeks later. */
export const nextShipOn = (shipOn: string, weeks: CadenceWeeks): string =>
  addDays(shipOn, weeks * 7)

/**
 * The shipment to plan when the one on `shipOn` is finished: one cadence later,
 * on the ship day chosen now. After an outage, whole cadences are skipped until
 * the charge is far enough away for a reminder.
 */
export const followingShipOn = (input: {
  shipOn: string
  weeks: CadenceWeeks
  day: ShipDay
  today: string
}): string => {
  let next = firstShipOn(input.shipOn, input.weeks, input.day)
  while (daysBetween(input.today, chargeOn(next)) < CHARGE_NOTICE_DAYS) {
    next = nextShipOn(next, input.weeks)
  }
  return next
}

/** The card is charged the day before shipping. */
export const chargeOn = (shipOn: string): string => addDays(shipOn, -1)

/** The reminder email goes out four days before shipping. */
export const remindOn = (shipOn: string): string => addDays(shipOn, -4)

/** First date on the ship day that is at least five days after `today`. */
export const resumeShipOn = (today: string, day: ShipDay): string => {
  const earliest = addDays(today, RESUME_NOTICE_DAYS)
  const candidate = weekdayOfWeek(earliest, day)
  return candidate >= earliest ? candidate : addDays(candidate, 7)
}

/**
 * Where a buyer's new cadence or ship day puts the next shipment, which was
 * planned on `shipOn` with the old cadence: the new cadence counted from the
 * shipment before it, on the new day, so a longer cadence never brings it
 * earlier. Never sooner than 5 days from today, so a reminder goes out first.
 */
export const rescheduledShipOn = (input: {
  shipOn: string
  oldWeeks: CadenceWeeks
  weeks: CadenceWeeks
  day: ShipDay
  today: string
}): string => {
  const previous = addDays(input.shipOn, -input.oldWeeks * 7)
  const counted = firstShipOn(previous, input.weeks, input.day)
  const earliest = resumeShipOn(input.today, input.day)
  return counted > earliest ? counted : earliest
}
