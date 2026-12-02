import type { KlaviyoEventPayload } from "../klaviyo"
import { normalizeCountry, wholesalePageUrl } from "../lifecycle-payloads"
import { addDays, chargeOn } from "./dates"
import { StandingOrderEvents } from "./event-names"
import { REASON_WORDS, type ReasonCode } from "./notice-reasons"

/** Events about a standing order that exists. `NotStarted` has none: see `buildNotStartedNotice`. */
type EventName = Exclude<
  (typeof StandingOrderEvents)[keyof typeof StandingOrderEvents],
  typeof StandingOrderEvents.NotStarted
>

export type NoticeItem = {
  product_title?: string | null
  variant_title?: string | null
  quantity: number
  /** Dollars. */
  unit_price?: number | null
}

/** What a notice is built from: plain values, already read. */
export type NoticeInput = {
  event: EventName
  standingOrder: {
    id: string
    currency_code: string
    cadence_weeks: number
    card_brand?: string | null
    card_last4?: string | null
    next_ship_on?: string | null
    country_code?: string | null
  }
  /** Null for events that have no run: Started and Canceled. */
  run: {
    id: string
    ship_on: string
    attempt: number
    retry_on?: string | null
    /** Dollars, tax included. */
    told_amount?: number | null
    /** ISO time the run was reminded. */
    reminded_at?: string | null
  } | null
  items: readonly NoticeItem[]
  /** The raw reason: told only to the owner. */
  reason?: string | null
  /** The fixed code of `reason`, which the buyer is told in plain words. */
  reasonCode?: ReasonCode | null
  /** When the event happened. Told apart from an earlier or later one of the same run. */
  at?: string | null
  buyer: { email?: string | null; first_name?: string | null; last_name?: string | null }
  companyName?: string | null
  /** The owner's inbox. */
  notifyEmail: string
}

const METRICS: Record<EventName, string> = {
  [StandingOrderEvents.Started]: "Standing Order Started",
  [StandingOrderEvents.Reminder]: "Standing Order Reminder",
  [StandingOrderEvents.PaymentFailed]: "Standing Order Payment Failed",
  [StandingOrderEvents.Held]: "Standing Order Held",
  [StandingOrderEvents.Paused]: "Standing Order Paused",
  [StandingOrderEvents.Canceled]: "Standing Order Canceled",
  [StandingOrderEvents.NeedsAttention]: "Standing Order Needs Attention",
}

/** Events the owner gets a copy of, besides the buyer. */
const COPIED_TO_OWNER: readonly EventName[] = [
  StandingOrderEvents.PaymentFailed,
  StandingOrderEvents.Held,
  StandingOrderEvents.Paused,
]

/** Events that name the card; the others do not. A reminder names the card it will charge. */
const NAMES_CARD: readonly EventName[] = [
  StandingOrderEvents.Reminder,
  StandingOrderEvents.PaymentFailed,
  StandingOrderEvents.NeedsAttention,
]

/** Events that happen again for one run or order (a retried hold, a pause after a resume). */
const REPEATS: readonly EventName[] = [
  StandingOrderEvents.Held,
  StandingOrderEvents.Paused,
  StandingOrderEvents.NeedsAttention,
]

const compact = <T extends Record<string, unknown>>(record: T): T =>
  Object.fromEntries(Object.entries(record).filter(([, value]) => value != null)) as T

/**
 * A repeated event never sends twice: the key is the event and the run, or the
 * standing order when there is no run. A declined payment adds its attempt, so
 * a later decline of the same run is sent as well. A reminder adds the run's
 * date and when it was reminded: a run moved to a new date is reminded again. An event that can happen
 * again (held, paused, needs attention) adds when it happened: the same event
 * delivered twice carries the same time and is dropped, a later one is not.
 */
function uniqueIdOf({ event, run, standingOrder, at }: NoticeInput): string {
  const base = `${event}:${run?.id ?? standingOrder.id}`
  if (event === StandingOrderEvents.PaymentFailed && run) {
    return `${base}:${run.attempt}`
  }
  if (event === StandingOrderEvents.Reminder && run) {
    return `${base}:${run.ship_on}:${run.reminded_at ?? ""}`
  }
  return REPEATS.includes(event) && at ? `${base}:${at}` : base
}

/** The buyer's reason: a fixed code and its plain words, never the raw text. */
function reasonProperties(reason: string | null | undefined, code: ReasonCode | null | undefined) {
  const known = code ?? (reason ? "other" : null)
  return known ? { ReasonCode: known, Reason: REASON_WORDS[known] } : {}
}

function propertiesOf(input: NoticeInput): Record<string, unknown> {
  const { standingOrder, run, items, reason } = input
  // A reminder for a held run tried again: it is charged on its retry date.
  const retried = input.event === StandingOrderEvents.Reminder ? run?.retry_on : null
  const shipOn = retried ? addDays(retried, 1) : (run?.ship_on ?? standingOrder.next_ship_on ?? undefined)
  return compact({
    StandingOrderId: standingOrder.id,
    RunId: run?.id,
    ShipDate: shipOn,
    ChargeDate: retried ?? (shipOn ? chargeOn(shipOn) : undefined),
    RetryDate: run?.retry_on,
    Items: items.map((item) =>
      compact({
        ProductTitle: item.product_title,
        VariantTitle: item.variant_title,
        Quantity: item.quantity,
        // Only a reminder gives prices: they are those the buyer is told.
        UnitPrice: input.event === StandingOrderEvents.Reminder ? item.unit_price : undefined,
      }),
    ),
    Total: run?.told_amount,
    Currency: standingOrder.currency_code,
    CardBrand: NAMES_CARD.includes(input.event) ? standingOrder.card_brand : undefined,
    CardLast4: NAMES_CARD.includes(input.event) ? standingOrder.card_last4 : undefined,
    CadenceWeeks: standingOrder.cadence_weeks,
    ...reasonProperties(reason, input.reasonCode),
    AccountURL: wholesalePageUrl(
      `/account/standing-orders/${standingOrder.id}`,
      normalizeCountry(standingOrder.country_code),
      "AccountURL",
    ),
  })
}

/**
 * The Klaviyo events for one standing order event. Customer events go to the
 * buyer. Held, Paused and Payment Failed are copied to the owner's inbox, with
 * the buyer and company named; Needs Attention goes to the owner only. The
 * owner's copy has its own key, so neither can hide the other.
 */
export function buildStandingOrderNotices(input: NoticeInput): KlaviyoEventPayload[] {
  const { event, buyer, notifyEmail, companyName } = input
  const metricName = METRICS[event]
  const properties = propertiesOf(input)
  const uniqueId = uniqueIdOf(input)
  const notices: KlaviyoEventPayload[] = []

  if (event !== StandingOrderEvents.NeedsAttention && buyer.email) {
    notices.push({
      metricName,
      profile: compact({
        email: buyer.email,
        first_name: buyer.first_name,
        last_name: buyer.last_name,
      }) as KlaviyoEventPayload["profile"],
      properties,
      uniqueId,
    })
  }
  if (event === StandingOrderEvents.NeedsAttention || COPIED_TO_OWNER.includes(event)) {
    notices.push({
      metricName,
      profile: { email: notifyEmail },
      properties: compact({
        ...properties,
        ReasonDetail: input.reason || undefined,
        Audience: "internal",
        BuyerEmail: buyer.email,
        CompanyName: companyName,
      }),
      uniqueId: event === StandingOrderEvents.NeedsAttention ? uniqueId : `${uniqueId}:internal`,
    })
  }
  return notices
}

/**
 * The owner's notice that a placed order asked for a standing order and none
 * was started. Keyed by the order, so it is sent once whatever the reason.
 */
export function buildNotStartedNotice({
  orderId,
  reason,
  notifyEmail,
}: {
  orderId: string
  reason: string
  notifyEmail: string
}): KlaviyoEventPayload {
  return {
    metricName: "Standing Order Not Started",
    profile: { email: notifyEmail },
    properties: { OrderId: orderId, Reason: reason, Audience: "internal" },
    uniqueId: `not_started:${orderId}`,
  }
}
