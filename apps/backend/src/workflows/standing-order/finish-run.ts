import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { STANDING_ORDER_MODULE } from "../../modules/standing-order"
import type StandingOrderModuleService from "../../modules/standing-order/service"
import type { FinishRunInput, FinishRunResult } from "../../modules/standing-order/service"
import { addDays, todayIn } from "../../utils/standing-order/dates"
import {
  StandingOrderEvents,
  type StandingOrderEventData,
} from "../../utils/standing-order/event-names"
import { isPastLateLimit, RUN_REASONS, type Outcome } from "../../utils/standing-order/run-plan"
import { isFinished } from "../../utils/standing-order/run-status"
import { isDefiniteRefusal } from "../../utils/standing-order/stripe-intents"
import type { RunContext } from "./run-context"
import { describeError } from "./run-errors"
import { intentsAtStripe } from "./run-intents"

type EventName = (typeof StandingOrderEvents)[keyof typeof StandingOrderEvents]
export type Ended = { orderId: string; runId: string }

const RETRY_AFTER_DAYS = 2
/** Payment statuses in which money is taken or on its way. */
const TAKEN = ["succeeded", "processing", "requires_capture"]

export const isTaken = (status: string): boolean => TAKEN.includes(status)

const logger = (container: MedusaContainer) => container.resolve(ContainerRegistrationKeys.LOGGER)

/**
 * Tells the rest of the system, after the writes. The state is already stored,
 * so a failing event bus is logged and does not fail the run.
 */
export async function emit(
  container: MedusaContainer,
  { orderId, runId }: Ended,
  name: EventName,
  reason?: string,
) {
  const data: StandingOrderEventData = {
    id: orderId,
    run_id: runId,
    at: new Date().toISOString(),
    ...(reason ? { reason } : {}),
  }
  try {
    await container.resolve(Modules.EVENT_BUS).emit({ name, data })
  } catch (error) {
    logger(container).error(`[Standing order] Run ${runId}: ${name} was not emitted: ${describeError(error)}`)
  }
}

const isUniqueConflict = (error: unknown): boolean =>
  /unique|already exists/i.test(String((error as Error)?.message))

/** Ends a run (see the service), once more when the next run was planned at the same moment. */
export async function finishRun(
  service: StandingOrderModuleService,
  input: FinishRunInput,
): Promise<FinishRunResult> {
  try {
    return await service.finishRun(input)
  } catch (error) {
    if (!isUniqueConflict(error)) {
      throw error
    }
    // Someone planned the next run at the same moment: it is found this time.
    return service.finishRun(input)
  }
}

const finish = ({ service, run, today }: RunContext, input: Omit<FinishRunInput, "runId" | "today">) =>
  finishRun(service, { ...input, runId: run.id, today })

const ended = ({ order, run }: RunContext): Ended => ({ orderId: order.id, runId: run.id })

/** Cancels at Stripe. A refusal for good is logged, and the status last read stands. */
async function cancelAtStripe(context: RunContext, id: string, lastStatus: string): Promise<string> {
  try {
    return (await context.gateway!.cancel(id)).status
  } catch (error) {
    if (!isDefiniteRefusal(error)) {
      throw error
    }
    logger(context.container).warn(
      `[Standing order] Run ${context.run.id}: payment ${id} was not canceled: ${describeError(error)}`,
    )
    return lastStatus
  }
}

type Released = "released" | "taken" | "lost_taken"

/**
 * Cancels the run's payments that were never taken, the stored one or one whose
 * id was lost. "taken": the stored payment turns out to be taken or on its way,
 * so the run must be settled instead. "lost_taken": one the run cannot settle.
 */
async function releasePayment(context: RunContext): Promise<Released> {
  const { gateway, intent } = context
  if (!gateway) {
    return "released"
  }
  if (intent) {
    return isTaken(await cancelAtStripe(context, intent.id, intent.status)) ? "taken" : "released"
  }
  let lost: { id: string; status: string }[]
  try {
    lost = await intentsAtStripe(context)
  } catch (error) {
    if (!isDefiniteRefusal(error)) {
      throw error
    }
    return "released"
  }
  for (const { id, status } of lost.filter(({ status }) => status !== "canceled")) {
    if (isTaken(await cancelAtStripe(context, id, status))) {
      return "lost_taken"
    }
  }
  return "released"
}

/** Runs `end` once the run's payments are released. */
async function afterRelease(context: RunContext, end: () => Promise<Outcome>): Promise<Outcome> {
  const released = await releasePayment(context)
  if (released === "taken") {
    return null
  }
  return released === "lost_taken" ? needsAttention(context, RUN_REASONS.unknownPayment) : end()
}

export async function succeed(context: RunContext, orderId: string): Promise<Outcome> {
  await finish(context, { run: { status: "succeeded", order_id: orderId, last_error: null } })
  return "adopt_order"
}

export const skip = (context: RunContext): Promise<Outcome> =>
  afterRelease(context, async () => {
    await finish(context, { run: { status: "skipped" } })
    return "skip"
  })

export const hold = (context: RunContext, reason: string): Promise<Outcome> =>
  afterRelease(context, async () => {
    if (await finish(context, { run: { status: "held", last_error: reason } })) {
      await emit(context.container, ended(context), StandingOrderEvents.Held, reason)
    }
    return "hold"
  })

/**
 * Stops the standing order: the card was declined twice, or the business is not
 * approved. Paused is sent only when this call paused it: a pause made meanwhile
 * (the buyer's, or the suspension's) already told the buyer.
 */
export const pause = (context: RunContext, reason: string): Promise<Outcome> =>
  afterRelease(context, async () => {
    const status = reason === RUN_REASONS.declined ? "failed" : "held"
    if ((await finish(context, { run: { status, last_error: reason }, pauseReason: reason })) === "paused") {
      await emit(context.container, ended(context), StandingOrderEvents.Paused, reason)
    }
    return "pause"
  })

export async function needsAttention(context: RunContext, reason: string): Promise<Outcome> {
  const { run, intent, now } = context
  const refunded = intent?.refunded && !run.refunded_at ? { refunded_at: now } : {}
  if (await finish(context, { run: { status: "needs_attention", last_error: reason, ...refunded } })) {
    await emit(context.container, ended(context), StandingOrderEvents.NeedsAttention, reason)
  }
  return "needs_attention"
}

/** The first decline: the same payment is tried once more in two days. */
export async function scheduleRetry(context: RunContext): Promise<Outcome> {
  const { service, run, intent, today } = context
  await service.updateStandingOrderRuns({
    id: run.id,
    attempt: run.attempt + 1,
    retry_on: addDays(today, RETRY_AFTER_DAYS),
    last_error: intent?.error ?? "declined",
  })
  await emit(context.container, ended(context), StandingOrderEvents.PaymentFailed, intent?.error ?? undefined)
  return "declined"
}

/**
 * Ends a run that keeps failing once it is past its late limit, so the owner is
 * told and the next date is planned. One that has, or may have, a payment needs
 * attention; one that cannot have one is held. Null when it is not due to end.
 */
export async function giveUp(
  container: MedusaContainer,
  runId: string,
  now: Date,
  error: unknown,
): Promise<Outcome> {
  const service: StandingOrderModuleService = container.resolve(STANDING_ORDER_MODULE)
  const run = await service.retrieveStandingOrderRun(runId)
  const today = todayIn(now)
  if (isFinished(run.status) || !isPastLateLimit({ shipOn: run.ship_on, retryOn: run.retry_on, today })) {
    return null
  }
  // A payment may exist as soon as the cart does: its id can be lost.
  const mayHavePayment = Boolean(run.payment_intent_id || run.payment_session_id || run.cart_id)
  const status = mayHavePayment ? "needs_attention" : "held"
  const reason = `The run kept failing: ${describeError(error)}`
  if (await finishRun(service, { runId, today, run: { status, last_error: reason } })) {
    const name = mayHavePayment ? StandingOrderEvents.NeedsAttention : StandingOrderEvents.Held
    await emit(container, { orderId: run.standing_order_id, runId }, name, reason)
  }
  return mayHavePayment ? "needs_attention" : "hold"
}
