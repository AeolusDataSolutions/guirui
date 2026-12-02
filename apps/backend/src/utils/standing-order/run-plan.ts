import { chargeOn, daysBetween, remindOn } from "./dates"

/** Days a charge or a retry may be late before the run is held. */
const LATE_LIMIT_DAYS = 3
/** Leaves time for Stripe's webhook to place the order itself. */
const COMPLETION_WAIT_MINUTES = 10
const MAX_ATTEMPTS = 2
/** Tries at placing the order for money already taken, before it is returned. */
const MAX_COMPLETIONS = 2
/**
 * Stored as `completion_attempts` when a refund starts. From then on the cart
 * may not complete (see `assert-run-cart.ts`), so a webhook that arrives late
 * cannot place an order for a refunded payment.
 */
export const COMPLETIONS_CLOSED = MAX_COMPLETIONS + 1

/** Why a run was held, its order paused, or the owner asked to look. */
export const RUN_REASONS = {
  company: "The business is not approved.",
  late: "The run was more than 3 days late.",
  notReminded: "No reminder was sent.",
  overTold: "The total is more than the amount in the reminder.",
  noTotal: "The cart could not be read.",
  declined: "The card was declined twice.",
  paymentCanceled: "The payment was canceled.",
  notConfirmed: "The payment could not be confirmed.",
  unknownPayment: "The payment is in an unexpected state.",
  refunded: "The payment was refunded because no order was placed.",
  refundRefused: "The payment was taken, no order was placed, and the refund was refused.",
} as const

/** Everything that decides what to do next with a run. */
export type RunFacts = {
  enabled: boolean
  orderStatus: string
  companyStatus: string | null
  today: string
  shipOn: string
  skipNext: boolean
  remindedAt: string | null
  toldAmount: number | null
  /** The cart's total, or what it would be. Null when it is not known. */
  total: number | null
  /** Why the goods, the cart or the card cannot be used, or null. */
  itemProblem: string | null
  attempt: number
  retryOn: string | null
  confirmedAttempt: number
  completionAttempts: number
  minutesSinceCompletion: number | null
  cartId: string | null
  orderIdForCart: string | null
  intent: { id: string; status: string; refunded: boolean } | null
}

export type NextStep =
  | { do: "nothing" }
  | { do: "skip" }
  | { do: "hold"; reason: string }
  | { do: "pause"; reason: string }
  | { do: "create_cart" }
  | { do: "create_intent" }
  | { do: "confirm" }
  | { do: "complete" }
  | { do: "adopt_order"; orderId: string }
  | { do: "declined" }
  | { do: "refund" }
  | { do: "needs_attention"; reason: string }

/** What taking a step led to: where the run stopped, or null to go on. */
export type Outcome = NextStep["do"] | null

const NOTHING: NextStep = { do: "nothing" }

/** Cents, as Stripe counts them. Wholesale sells in USD and CAD only. */
export const toCents = (amount: number): number => Math.round(amount * 100)

const hold = (reason: string): NextStep => ({ do: "hold", reason })

/** More than 3 days after the charge date, or after the retry date when set. */
export const isPastLateLimit = (run: { shipOn: string; retryOn: string | null; today: string }): boolean =>
  daysBetween(run.retryOn ?? chargeOn(run.shipOn), run.today) > LATE_LIMIT_DAYS

/**
 * Whether a run is to be reminded now: from the reminder day up to, not
 * including, the charge day. On or after that day the run has no reminder, and
 * is held when it comes to be charged.
 */
export const isReminderDue = (facts: {
  enabled: boolean
  orderStatus: string
  runStatus: string
  companyStatus: string | null
  skipNext: boolean
  shipOn: string
  today: string
}): boolean =>
  facts.enabled &&
  facts.orderStatus === "active" &&
  facts.runStatus === "scheduled" &&
  facts.companyStatus === "approved" &&
  !facts.skipNext &&
  remindOn(facts.shipOn) <= facts.today &&
  facts.today < chargeOn(facts.shipOn)

/** The rules a charge must pass, or null when it passes them all. */
function chargeProblem(facts: RunFacts): NextStep | null {
  const { remindedAt, toldAmount, total, itemProblem } = facts
  if (isPastLateLimit(facts)) {
    return hold(RUN_REASONS.late)
  }
  if (!remindedAt || toldAmount === null) {
    return hold(RUN_REASONS.notReminded)
  }
  if (total !== null && toCents(total) > toCents(toldAmount)) {
    return hold(RUN_REASONS.overTold)
  }
  if (itemProblem) {
    return hold(itemProblem)
  }
  return facts.cartId && total === null ? hold(RUN_REASONS.noTotal) : null
}

const isWaiting = ({ today, shipOn, retryOn }: RunFacts): boolean =>
  today < (retryOn ?? chargeOn(shipOn))

/** No payment yet. */
function prepare(facts: RunFacts): NextStep {
  if (facts.orderStatus !== "active" || isWaiting(facts)) {
    return NOTHING
  }
  if (facts.companyStatus !== "approved") {
    return { do: "pause", reason: RUN_REASONS.company }
  }
  if (facts.skipNext) {
    return { do: "skip" }
  }
  return chargeProblem(facts) ?? { do: facts.cartId ? "create_intent" : "create_cart" }
}

/**
 * A payment Stripe can still be asked to confirm. Nothing was charged, so the
 * rules apply again: the job may be back after an outage, or the retry is due
 * days after the first try. A skip asked for since then means the next run.
 */
function beforeConfirm(facts: RunFacts): NextStep {
  if (facts.retryOn && facts.today < facts.retryOn) {
    return NOTHING
  }
  if (facts.orderStatus !== "active") {
    return { do: "skip" }
  }
  if (facts.companyStatus !== "approved") {
    return { do: "pause", reason: RUN_REASONS.company }
  }
  return chargeProblem(facts) ?? { do: "confirm" }
}

/** A payment exists and has not been taken. */
function charge(facts: RunFacts, status: string): NextStep {
  switch (status) {
    case "processing":
      return NOTHING
    case "canceled":
      return hold(RUN_REASONS.paymentCanceled)
    case "requires_confirmation":
    case "requires_payment_method":
    case "requires_action":
      break
    default:
      return { do: "needs_attention", reason: RUN_REASONS.unknownPayment }
  }
  if (facts.confirmedAttempt < facts.attempt) {
    return beforeConfirm(facts)
  }
  if (status === "requires_confirmation") {
    return hold(RUN_REASONS.notConfirmed)
  }
  return facts.attempt < MAX_ATTEMPTS
    ? { do: "declined" }
    : { do: "pause", reason: RUN_REASONS.declined }
}

/** The money is taken: place the order, or give the money back. */
function settle({ completionAttempts, minutesSinceCompletion }: RunFacts): NextStep {
  if (completionAttempts === 0) {
    return { do: "complete" }
  }
  if (minutesSinceCompletion !== null && minutesSinceCompletion < COMPLETION_WAIT_MINUTES) {
    return NOTHING
  }
  return { do: completionAttempts < MAX_COMPLETIONS ? "complete" : "refund" }
}

/**
 * A run of a paused or canceled order that was started (it has a cart or a
 * payment) and whose money is neither taken nor on its way. A pause cannot end
 * it at once, since a payment at Stripe may belong to it: the job ends it as
 * skipped, which cancels that payment, so a resume never charges it beside the
 * new run. A processing payment is waited for; a taken one is settled.
 */
const isStoppedMidway = ({ orderStatus, cartId, intent }: RunFacts): boolean =>
  orderStatus !== "active" && Boolean(cartId || intent) && intent?.status !== "processing"

/**
 * What to do next with a run that is not finished. An order for the run's cart
 * wins over everything. Money already taken is settled whatever has changed
 * since, the switch included. Anything that could lead to a charge needs the
 * switch on and passes every rule first.
 */
export function nextStep(facts: RunFacts): NextStep {
  if (facts.orderIdForCart) {
    return { do: "adopt_order", orderId: facts.orderIdForCart }
  }
  if (facts.intent?.refunded) {
    return { do: "needs_attention", reason: RUN_REASONS.refunded }
  }
  if (facts.intent?.status === "succeeded") {
    return settle(facts)
  }
  if (!facts.enabled) {
    return NOTHING
  }
  if (isStoppedMidway(facts)) {
    return { do: "skip" }
  }
  return facts.intent ? charge(facts, facts.intent.status) : prepare(facts)
}
