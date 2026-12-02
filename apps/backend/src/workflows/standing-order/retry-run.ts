import type { MedusaContainer } from "@medusajs/framework/types"
import { STANDING_ORDER_MODULE } from "../../modules/standing-order"
import type StandingOrderModuleService from "../../modules/standing-order/service"
import { addDays, remindOn, todayIn } from "../../utils/standing-order/dates"
import { estimateRun, toldLines } from "../../utils/standing-order/estimate"
import type { ToldLine } from "../../utils/standing-order/event-names"
import { isOpenRun } from "../../utils/standing-order/run-status"
import { isEnabled } from "../../utils/standing-order/pricing"
import { gatewayFor } from "../../utils/standing-order/run-gateway"
import { toCents } from "../../utils/standing-order/run-plan"
import { StripeRequestError } from "../../utils/standing-order/stripe-intents"
import { ChangeRefused } from "./change"
import { isTaken } from "./finish-run"
import { announceReminder } from "./remind-runs"
import { defaultDeps, loadCustomer, type Order, type Run, type RunDeps } from "./run-context"
import { whileRunLocked } from "./run-lock"

/** Days of notice a buyer reminded by a retry gets before the charge. */
const RETRY_NOTICE_DAYS = 2

/** A clock can differ a little from Stripe's. */
const CLOCK_SLACK_MS = 10 * 60 * 1000

/** Why a held run cannot be tried again. Shown to the admin. */
export const RETRY_REFUSALS = {
  off: "Standing orders are turned off right now, so nothing can be charged.",
  notHeld: "Only a held run can be tried again.",
  hasPayment: "This run has a payment. It needs the owner's attention, so it was left as it is.",
  notActive: "The standing order must be active to try one of its runs again.",
  company: "The business is not approved.",
  taken: "A payment for this run was taken or is on its way at Stripe. It needs the owner's attention, so it was left as it is.",
  stripe: "Stripe could not be asked about this run's payments. Try again in a minute.",
  noToldLines: "This run has no record of what the reminder told the buyer, so it cannot be charged.",
  nextRun:
    "The next shipment is already reminded or about to be, so this run would be charged beside it. Skip or move one of them first.",
  changed: "The run or its standing order changed meanwhile. Nothing was changed.",
  reminderFailed: "The reminder could not be sent to the buyer, so nothing was changed. Try again in a minute.",
} as const

/** Whether the cheap conditions for a retry hold. The rest is checked when it is tried. */
export const isRetryable = (
  run: { status: string; payment_intent_id: string | null },
  order: { status: string },
  companyStatus: string | null,
): boolean =>
  run.status === "held" &&
  !run.payment_intent_id &&
  order.status === "active" &&
  companyStatus === "approved" &&
  isEnabled(process.env)

const money = (value: number) => value.toFixed(2)

/**
 * Cancels the payments Stripe holds for the run that were never taken, so a
 * new cart starts clean. Refuses, before canceling any, when one was taken or
 * is on its way.
 */
async function releaseStripe(context: {
  container: MedusaContainer
  order: Order
  run: Run
  deps: RunDeps
}): Promise<void> {
  const { container, order, run, deps } = context
  const gateway = gatewayFor(order.provider_id, { stripe: deps.stripe, env: deps.env, refunded: false })
  if (!gateway?.isStripe) {
    return
  }
  const { accountHolderId } = await loadCustomer(container, order)
  if (!accountHolderId) {
    return
  }
  try {
    const found = await gateway.intentsForRun({
      customerId: accountHolderId,
      runId: run.id,
      since: new Date(new Date(run.created_at).getTime() - CLOCK_SLACK_MS),
    })
    if (found.some(({ status }) => isTaken(status))) {
      throw new ChangeRefused(409, RETRY_REFUSALS.taken)
    }
    for (const { id } of found.filter(({ status }) => status !== "canceled")) {
      // A payment taken since it was listed is seen by the cancel.
      if (isTaken((await gateway.cancel(id)).status)) {
        throw new ChangeRefused(409, RETRY_REFUSALS.taken)
      }
    }
  } catch (error) {
    if (error instanceof StripeRequestError) {
      throw new ChangeRefused(409, RETRY_REFUSALS.stripe)
    }
    throw error
  }
}

type RetryContext = {
  container: MedusaContainer
  service: StandingOrderModuleService
  order: Order
  run: Run
  deps: RunDeps
  now: Date
  today: string
}

/** Refuses when the order's next run is reminded or about to be: the two would be charged side by side. */
async function assertNoNextRun({ service, order, run, today }: RetryContext): Promise<void> {
  const others = (await service.listStandingOrderRuns(
    { standing_order_id: order.id, status: ["scheduled", "reminded"] } as never,
    { select: ["id", "ship_on", "status", "cart_id", "payment_intent_id"] },
  )) as unknown as Run[]
  if (
    others.some(
      (other) =>
        other.id !== run.id && isOpenRun(other) && (other.status === "reminded" || remindOn(other.ship_on) <= today),
    )
  ) {
    throw new ChangeRefused(409, RETRY_REFUSALS.nextRun)
  }
}

/** A run that was reminded: charged today for no more than it was told. */
async function retryToldRun(context: RetryContext): Promise<void> {
  const { container, service, order, run, deps, today } = context
  const told = run.told_lines as ToldLine[] | null
  if (!told?.length) {
    throw new ChangeRefused(409, RETRY_REFUSALS.noToldLines)
  }
  // Priced for today: the job charges it as soon as it takes it.
  const estimate = await estimateRun(
    container,
    order.id,
    told.map(({ variant_id, quantity }) => ({ variant_id, quantity: Number(quantity) })),
    undefined,
    today,
  )
  if (estimate.problem) {
    throw new ChangeRefused(409, estimate.problem)
  }
  const toldAmount = Number(run.told_amount)
  if (toCents(estimate.total) > toCents(toldAmount)) {
    throw new ChangeRefused(
      409,
      `The total is now ${money(estimate.total)}, more than the amount in the reminder (${money(toldAmount)}).`,
    )
  }

  await releaseStripe({ container, order, run, deps })
  if (!(await service.reopenHeldRun({ runId: run.id, retryOn: today }))) {
    throw new ChangeRefused(409, RETRY_REFUSALS.changed)
  }
}

/** The fields `reopenHeldRun` writes, as they were, to put a run back. */
const reopenedFields = (run: Run) => ({
  status: run.status,
  retry_on: run.retry_on,
  cart_id: run.cart_id,
  payment_session_id: run.payment_session_id,
  confirmed_attempt: run.confirmed_attempt,
  attempt: run.attempt,
  completion_attempts: run.completion_attempts,
  last_error: run.last_error,
  told_amount: run.told_amount,
  told_lines: run.told_lines,
  reminded_at: run.reminded_at,
})

/**
 * A run held before its buyer was reminded (no told amount or no reminder):
 * estimated now from the order's items, the buyer reminded of that total, and
 * charged two days later, so the buyer has notice and can skip or edit. A
 * reminder that cannot be announced puts the run back as it was.
 */
async function remindAgain(context: RetryContext): Promise<void> {
  const { container, service, order, run, deps, now, today } = context
  const retryOn = addDays(today, RETRY_NOTICE_DAYS)
  const estimate = await estimateRun(container, order.id, undefined, undefined, retryOn)
  if (estimate.problem) {
    throw new ChangeRefused(409, estimate.problem)
  }
  await releaseStripe({ container, order, run, deps })
  // Stored as JSON: a list of lines, as the reminder stores it.
  const lines = toldLines(estimate.lines) as unknown as Record<string, unknown>
  const told = { told_amount: estimate.total, told_lines: lines, reminded_at: now }
  if (!(await service.reopenHeldRun({ runId: run.id, retryOn, told }))) {
    throw new ChangeRefused(409, RETRY_REFUSALS.changed)
  }
  try {
    await announceReminder(container, { orderId: order.id, runId: run.id })
  } catch {
    await service.updateStandingOrderRuns({ id: run.id, ...reopenedFields(run) } as never)
    throw new ChangeRefused(409, RETRY_REFUSALS.reminderFailed)
  }
}

/**
 * Makes a held run due again, for the worker's job to take. Nothing here
 * charges, builds a cart or places an order: the server and the worker are
 * separate processes, and only the worker works on runs.
 *
 * Allowed for a held run with no payment, on an active standing order of an
 * approved business, while the order's next run is not reminded or about to
 * be. A run that was reminded is due today, if its items still ship for no
 * more than it was told. A run held before its reminder is reminded now and
 * due in two days (see `remindAgain`). Payments Stripe holds for it are
 * canceled first; one that was taken stops the retry.
 */
export async function retryHeldRun(
  container: MedusaContainer,
  runId: string,
  { deps = defaultDeps(), now = new Date() }: { deps?: RunDeps; now?: Date } = {},
): Promise<void> {
  const service: StandingOrderModuleService = container.resolve(STANDING_ORDER_MODULE)
  await whileRunLocked(container, runId, async () => {
    const run = (await service.retrieveStandingOrderRun(runId)) as unknown as Run
    const order = (await service.retrieveStandingOrder(run.standing_order_id, {
      relations: ["items"],
    })) as unknown as Order
    if (!isEnabled(deps.env)) {
      throw new ChangeRefused(409, RETRY_REFUSALS.off)
    }
    if (run.status !== "held") {
      throw new ChangeRefused(409, RETRY_REFUSALS.notHeld)
    }
    if (run.payment_intent_id) {
      throw new ChangeRefused(409, RETRY_REFUSALS.hasPayment)
    }
    if (order.status !== "active") {
      throw new ChangeRefused(409, RETRY_REFUSALS.notActive)
    }
    if ((await loadCustomer(container, order)).companyStatus !== "approved") {
      throw new ChangeRefused(409, RETRY_REFUSALS.company)
    }
    const context: RetryContext = { container, service, order, run, deps, now, today: todayIn(now) }
    await assertNoNextRun(context)
    const reminded = run.told_amount != null && Boolean(run.reminded_at)
    await (reminded ? retryToldRun(context) : remindAgain(context))
  })
}
