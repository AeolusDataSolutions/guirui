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

/* ---------- Managing a standing order in the account ---------- */

export const MIN_QUANTITY = 1
export const MAX_QUANTITY = 200
export const MAX_LINES = 50

type RunLike = {
  id?: string
  status: string
  ship_on: string
  charge_on: string
  retry_on?: string | null
  /** 2 once the card was declined and a second try is planned. */
  attempt?: number
}

type OrderLike = {
  status: string
  paused_reason?: string | null
  next_ship_on?: string | null
  next_charge_on?: string | null
  runs?: readonly RunLike[]
}

export const OPEN_RUN_STATUSES = ["scheduled", "reminded", "processing"]

const isOpenRunStatus = (status: string): boolean =>
  OPEN_RUN_STATUSES.includes(status)

export type RunLabel =
  | "scheduled"
  | "reminded"
  | "charging"
  | "retrying"
  | "shipped"
  | "held"
  | "declined"
  | "skipped"
  | "attention"
  | "unknown"

const RUN_LABELS: Record<string, RunLabel> = {
  scheduled: "scheduled",
  reminded: "reminded",
  processing: "charging",
  succeeded: "shipped",
  held: "held",
  failed: "declined",
  skipped: "skipped",
  needs_attention: "attention",
}

/** Attempts at the card before the run's payment is declined for good. */
const DECLINED_ATTEMPT = 2

/**
 * Whether the card was declined and a second try is planned. A retry date
 * alone is not enough: Guirui trying a held run again sets one too.
 */
const isDeclinedRetry = (run: { retry_on?: string | null; attempt?: number }): boolean =>
  Boolean(run.retry_on) && (run.attempt ?? 1) >= DECLINED_ATTEMPT

/** The message key for a run's state. A run with a second card attempt due is retrying. */
export const runLabel = (run: {
  status: string
  retry_on?: string | null
  attempt?: number
}): RunLabel =>
  isDeclinedRetry(run) && isOpenRunStatus(run.status)
    ? "retrying"
    : (RUN_LABELS[run.status] ?? "unknown")

/** The retry note to show beside a run: "declined" only after a real decline, else null. */
export const retryNote = (run: { retry_on?: string | null; attempt?: number }): "declined" | null =>
  isDeclinedRetry(run) ? "declined" : null

/**
 * When a run is charged and ships. Once it has a retry date (a declined card,
 * or a held run Guirui tries again) it is charged that day and ships the day
 * after, as the reminder email says, whatever its first dates were.
 */
export const runDates = (run: {
  ship_on: string
  charge_on: string
  retry_on?: string | null
}): { chargeOn: string; shipOn: string } =>
  run.retry_on
    ? { chargeOn: run.retry_on, shipOn: fromUtc(toUtc(run.retry_on) + DAY_MS) }
    : { chargeOn: run.charge_on, shipOn: run.ship_on }

/** The run the buyer is waiting for: the earliest one that has not ended. */
export const upcomingRun = <Run extends RunLike>(order: {
  runs?: readonly Run[]
}): Run | null =>
  (order.runs ?? [])
    .filter((run) => isOpenRunStatus(run.status))
    .sort((a, b) => a.ship_on.localeCompare(b.ship_on))[0] ?? null

/** Which shipment an edit made today lands on. `shipOn` is the shipment it is counted from. */
export type EditTarget = {
  /**
   * upcoming: the next shipment itself. following: the one after `shipOn`
   * (null: after the next one). resume: the order is paused; it applies once resumed.
   */
  applies: "upcoming" | "following" | "resume"
  shipOn: string | null
  /** Only with resume: who paused it, so the note never says "you" for a pause the buyer did not make. */
  pausedBy?: PausedBy
}

export type PausedBy = "you" | "guirui" | "other"

const pausedByOf = (reason: string | null | undefined): PausedBy =>
  reason === "buyer" ? "you" : reason === "admin" ? "guirui" : "other"

/**
 * The shipments that have ended and are behind the buyer, latest first: those
 * shipped, and those dated before today. A run skipped or held ahead of its
 * date (by a pause or a skip) is not a past shipment.
 */
export const pastRuns = <Run extends RunLike>(
  runs: readonly Run[] | undefined,
  today: string
): Run[] =>
  (runs ?? [])
    .filter((run) => !isOpenRunStatus(run.status) && (run.status === "succeeded" || run.ship_on < today))
    .sort((a, b) => b.ship_on.localeCompare(a.ship_on))

/**
 * Where an edit goes, by the backend's rule: before the open run's charge day
 * it changes that run; from the charge day, or while a run is being charged or
 * waits to retry, it is saved for the following one. Null for a canceled order.
 */
export const editTarget = (order: OrderLike, today: string): EditTarget | null => {
  if (order.status === "canceled") return null
  if (order.status === "paused") {
    return { applies: "resume", shipOn: null, pausedBy: pausedByOf(order.paused_reason) }
  }

  const open = upcomingRun(order)
  const shipOn = open?.ship_on ?? order.next_ship_on ?? null
  const chargeOn = open?.charge_on ?? order.next_charge_on ?? null
  const busy = open?.status === "processing" || Boolean(open?.retry_on)
  return !busy && chargeOn !== null && today < chargeOn
    ? { applies: "upcoming", shipOn }
    : { applies: "following", shipOn }
}

/** Whether the buyer may change the items, schedule or address. A canceled order is closed. */
export const canEdit = (order: OrderLike, today: string): boolean =>
  editTarget(order, today) !== null

/** Skip is for a run nothing has started on, before its charge day. */
export const canSkip = (order: OrderLike, today: string): boolean => {
  const run = upcomingRun(order)
  return (
    order.status === "active" &&
    run !== null &&
    (run.status === "scheduled" || run.status === "reminded") &&
    !run.retry_on &&
    today < run.charge_on
  )
}

export type AttentionKey =
  | "pausedByYou"
  | "pausedByGuirui"
  | "companySuspended"
  | "companyNotApproved"
  | "cardDeclined"
  | "paymentFailed"
  | "pausedOther"
  | "runHeld"
  | "runAttention"

/** `paused_reason` is a code for a buyer's, an admin's or a suspension pause, and the run's own reason text otherwise. */
const PAUSE_REASONS: Record<string, AttentionKey> = {
  buyer: "pausedByYou",
  admin: "pausedByGuirui",
  company_suspended: "companySuspended",
  "The business is not approved.": "companyNotApproved",
  "The card was declined twice.": "cardDeclined",
  "The payment was canceled.": "paymentFailed",
  "The payment could not be confirmed.": "paymentFailed",
}

const RUN_TROUBLES: Record<string, AttentionKey> = {
  held: "runHeld",
  failed: "cardDeclined",
  needs_attention: "runAttention",
}

/**
 * Why the order needs a word to the buyer: the reason it is paused, or the
 * trouble of its latest finished run (`shipOn` says which). Unknown reasons
 * are generic. Null when there is nothing to say.
 */
export const attentionOf = (
  order: OrderLike
): { key: AttentionKey; shipOn: string | null } | null => {
  if (order.status === "paused") {
    return {
      key: PAUSE_REASONS[order.paused_reason ?? ""] ?? "pausedOther",
      shipOn: null,
    }
  }
  if (order.status !== "active") return null

  const latest = [...(order.runs ?? [])]
    .filter((run) => !isOpenRunStatus(run.status))
    .sort((a, b) => b.ship_on.localeCompare(a.ship_on))[0]
  const key = latest ? RUN_TROUBLES[latest.status] : undefined
  return latest && key ? { key, shipOn: latest.ship_on } : null
}

/**
 * The backend's own words for a refused change, which are written for buyers,
 * or null (use a generic message) for anything else, such as a validation
 * message or an error that is not a refusal.
 */
export const buyerMessage = (
  status: number | undefined,
  message: string | undefined
): string | null => {
  const text = message?.trim()
  if (!text || (status !== 400 && status !== 409)) return null
  return text.startsWith("Invalid request") ? null : text
}

/** A quantity typed by the buyer: a whole number from 1 to 200, else null. */
export const clampQuantity = (value: unknown): number | null => {
  const text = String(value ?? "").trim()
  if (!/^\d+$/.test(text)) return null
  const quantity = Number(text)
  return quantity >= MIN_QUANTITY && quantity <= MAX_QUANTITY ? quantity : null
}

export type DraftLine = { variant_id: string; quantity: number }

/** What is wrong with a draft of items, as a message key, or null when it can be saved. */
export const draftProblem = (
  lines: readonly DraftLine[]
): "empty" | "tooMany" | "duplicate" | "quantity" | null => {
  if (lines.length === 0) return "empty"
  if (lines.length > MAX_LINES) return "tooMany"
  if (new Set(lines.map((line) => line.variant_id)).size !== lines.length) {
    return "duplicate"
  }
  return lines.every((line) => clampQuantity(line.quantity) !== null)
    ? null
    : "quantity"
}

/** True when the draft is not what is already saved, whatever the order of lines. */
export const draftChanged = (
  saved: readonly DraftLine[],
  draft: readonly DraftLine[]
): boolean => {
  if (saved.length !== draft.length) return true
  const quantities = new Map(saved.map((line) => [line.variant_id, line.quantity]))
  return draft.some((line) => quantities.get(line.variant_id) !== line.quantity)
}

const ADDRESS_REQUIRED = [
  "first_name",
  "last_name",
  "address_1",
  "city",
  "postal_code",
  "country_code",
] as const
const ADDRESS_OPTIONAL = ["company", "address_2", "province", "phone"] as const

export type AddressInput = Record<
  (typeof ADDRESS_REQUIRED)[number],
  string
> &
  Record<(typeof ADDRESS_OPTIONAL)[number], string | null>

const trimmed = (value: unknown): string =>
  typeof value === "string" ? value.trim() : ""

/**
 * The address as the backend accepts it: only its fields, trimmed, an empty
 * optional one null, the country in lower case. Null when a required one is empty.
 */
export const toAddressInput = (address: Record<string, unknown>): AddressInput | null => {
  if (ADDRESS_REQUIRED.some((key) => !trimmed(address[key]))) return null
  const required = Object.fromEntries(
    ADDRESS_REQUIRED.map((key) => [key, trimmed(address[key])])
  )
  const optional = Object.fromEntries(
    ADDRESS_OPTIONAL.map((key) => [key, trimmed(address[key]) || null])
  )
  return {
    ...required,
    ...optional,
    country_code: required.country_code.toLowerCase(),
  } as AddressInput
}

/**
 * What to do with a Stripe SetupIntent: only a succeeded one that names its
 * payment method is sent to the backend; anything else is an error to show.
 */
export const cardSetupStep = (
  status: string | undefined,
  paymentMethod: unknown
): { action: "save"; paymentMethodId: string } | { action: "error" } =>
  status === "succeeded" && typeof paymentMethod === "string" && paymentMethod
    ? { action: "save", paymentMethodId: paymentMethod }
    : { action: "error" }

/**
 * What a list row shows: the upcoming run's ship date and told total (null: not
 * told yet). A paused or canceled order has no shipment, so no date or total.
 */
export const listRow = (order: {
  status: string
  next_ship_on?: string | null
  upcoming_run?: {
    ship_on: string
    charge_on: string
    retry_on?: string | null
    told_amount: number | null
  } | null
}): { shipOn: string | null; total: number | null; showTotal: boolean } =>
  order.status === "active"
    ? {
        shipOn: (order.upcoming_run ? runDates(order.upcoming_run).shipOn : null) ?? order.next_ship_on ?? null,
        total: order.upcoming_run?.told_amount ?? null,
        showTotal: true,
      }
    : { shipOn: null, total: null, showTotal: false }

/**
 * A variant's name in the catalog: the product title, with the variant's title
 * after it unless it is the default one or the product title already says it
 * ("01 Mist · 1 kg" and "1 kg" is "01 Mist · 1 kg").
 */
export const variantLabel = (product: string, variant: string | null | undefined): string => {
  const extra = variant?.trim()
  if (!extra || extra === "Default" || product.toLowerCase().includes(extra.toLowerCase())) {
    return product
  }
  return `${product} - ${extra}`
}

/** The total the buyer was shown for an edit, sent with it, or null when it is not a real amount. */
export const shownTotal = (total: number | null | undefined): number | null =>
  typeof total === "number" && Number.isFinite(total) && total >= 0 ? total : null

/** Finds the standing order created from a given wholesale order id, if any. */
export const standingOrderForOrder = <T extends { source_order_id?: string | null }>(
  orders: readonly T[],
  orderId: string
): T | null =>
  orderId ? (orders.find((order) => order.source_order_id === orderId) ?? null) : null

/** The next repeat ship date to show on an order confirmation, or null when not active. */
export const confirmationNextShipOn = (
  order: Parameters<typeof listRow>[0]
): string | null => listRow(order).shipOn
