import { isSampleProduct } from "./samples.ts"

/** Version of the terms shown with "Repeat this order"; the backend rejects any other. */
export const CONSENT_VERSION = "2026-12-01"

export const REPEAT_WEEKS = [2, 4, 6, 8] as const
export const REPEAT_DAYS = [1, 2, 3] as const
export const DEFAULT_REPEAT_WEEKS = 4
export const DEFAULT_REPEAT_DAY = 1

export type RepeatWeeks = (typeof REPEAT_WEEKS)[number]
/** Monday is 1, Tuesday 2, Wednesday 3. */
export type RepeatDay = (typeof REPEAT_DAYS)[number]
export type RepeatChoice = { weeks: RepeatWeeks; day: RepeatDay }

/** The cart metadata key the backend reads when the order is placed. */
export const METADATA_KEY = "standing_order"

type RepeatCart = {
  items?: readonly {
    unit_price?: number | null
    product?: { metadata?: Record<string, unknown> | null } | null
  }[] | null
  metadata?: Record<string, unknown> | null
}

type SessionLike = { data?: Record<string, unknown> | null }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** The public switch. Anything but the exact string "true" is off. */
export const standingOrdersEnabled = (): boolean =>
  process.env.NEXT_PUBLIC_STANDING_ORDERS_ENABLED === "true"

/** True when the cart holds a line that costs money and is not the free sample box. */
const hasRepeatableLine = (cart: RepeatCart | null | undefined): boolean =>
  Boolean(
    cart?.items?.some(
      (item) =>
        (item.unit_price ?? 0) > 0 &&
        !(item.product && isSampleProduct(item.product))
    )
  )

/** True when the cart holds the free sample box, which is never repeated. */
export const hasSampleLine = (cart: RepeatCart | null | undefined): boolean =>
  Boolean(
    cart?.items?.some((item) => item.product && isSampleProduct(item.product))
  )

/** Whether to offer "Repeat this order" on this cart. */
export const canRepeat = (
  cart: RepeatCart | null | undefined,
  access: string,
  enabled: boolean = standingOrdersEnabled()
): boolean => enabled && access === "approved" && hasRepeatableLine(cart)

/**
 * The cart metadata patch for a choice. Medusa merges metadata by key and
 * deletes a key set to an empty string, so null removes only this key.
 */
export const choiceToMetadata = (
  choice: RepeatChoice | null
): Record<string, unknown> => ({
  [METADATA_KEY]: choice
    ? { weeks: choice.weeks, day: choice.day, consent_version: CONSENT_VERSION }
    : "",
})

/** The stored choice, or null when it is missing, malformed or from other terms. */
export const metadataToChoice = (
  metadata: Record<string, unknown> | null | undefined
): RepeatChoice | null => {
  const value = metadata?.[METADATA_KEY]
  if (!isRecord(value) || value.consent_version !== CONSENT_VERSION) {
    return null
  }
  const weeks = REPEAT_WEEKS.find((candidate) => candidate === value.weeks)
  const day = REPEAT_DAYS.find((candidate) => candidate === value.day)
  return weeks === undefined || day === undefined ? null : { weeks, day }
}

/** The calendar day it is in Los Angeles, as YYYY-MM-DD. */
export const todayInLosAngeles = (now: Date = new Date()): string =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now)

const DAY_MS = 24 * 60 * 60 * 1000

const toUtc = (date: string): number => Date.parse(`${date}T00:00:00Z`)

const fromUtc = (time: number): string => new Date(time).toISOString().slice(0, 10)

/**
 * The first ship dates, by the backend's rule: the chosen weekday in the ISO
 * week that is `weeks` after the week of `today`, then `weeks` weeks apart.
 * Whole days on UTC midnight, so clock changes never move a date.
 */
export const nextDates = (
  choice: RepeatChoice,
  today: string,
  count: number
): string[] => {
  const target = toUtc(today) + choice.weeks * 7 * DAY_MS
  const weekday = new Date(target).getUTCDay() || 7
  const first = target + (choice.day - weekday) * DAY_MS
  return Array.from({ length: Math.max(0, count) }, (_, index) =>
    fromUtc(first + index * choice.weeks * 7 * DAY_MS)
  )
}

/**
 * What a new payment session starts with: ask Stripe to keep the card for
 * later charges when the cart holds a valid choice, and never otherwise.
 */
export const paymentSessionData = (
  cart: RepeatCart | null | undefined,
  enabled: boolean = standingOrdersEnabled()
): { setup_future_usage: "off_session" } | undefined =>
  enabled && hasRepeatableLine(cart) && metadataToChoice(cart?.metadata)
    ? { setup_future_usage: "off_session" }
    : undefined

/** True when an existing session was started with different card-saving than the cart now wants. */
export const needsNewPaymentSession = (
  cart: RepeatCart | null | undefined,
  session: SessionLike,
  enabled: boolean = standingOrdersEnabled()
): boolean =>
  (session.data?.setup_future_usage === "off_session") !==
  (paymentSessionData(cart, enabled) !== undefined)

export type RepeatFormState = {
  repeat: boolean
  weeks: RepeatWeeks
  day: RepeatDay
  agreed: boolean
}

/** The form for a saved choice (null: nothing saved). Also what a failed save returns to. */
export const repeatFormState = (choice: RepeatChoice | null): RepeatFormState => ({
  repeat: choice !== null,
  weeks: choice?.weeks ?? DEFAULT_REPEAT_WEEKS,
  day: choice?.day ?? DEFAULT_REPEAT_DAY,
  agreed: choice !== null,
})

/**
 * What to save for the form as it now stands. `lastSent` is the last value
 * sent to the cart, not the cart prop, which lags a fast tick then untick.
 * The choice is stored only with both the box and the agreement ticked.
 */
export const planSave = (
  lastSent: RepeatChoice | null,
  form: RepeatFormState
): { send: boolean; wanted: RepeatChoice | null } => {
  const wanted =
    form.repeat && form.agreed ? { weeks: form.weeks, day: form.day } : null
  const unchanged =
    wanted === null
      ? lastSent === null
      : lastSent?.weeks === wanted.weeks && lastSent.day === wanted.day
  return { send: !unchanged, wanted }
}

/** Most attempts to replace a payment session that does not match the cart's choice. */
export const MAX_REPLACEMENT_ATTEMPTS = 3

/**
 * What checkout does about a payment session that was started the wrong way
 * round. While it is stale the card form stays hidden, so no card is entered
 * on a session that would save the card wrongly.
 */
export const replacementStep = (input: {
  stale: boolean
  inFlight: boolean
  attempts: number
}): "none" | "wait" | "replace" | "failed" => {
  if (!input.stale) return "none"
  if (input.inFlight) return "wait"
  return input.attempts >= MAX_REPLACEMENT_ATTEMPTS ? "failed" : "replace"
}
