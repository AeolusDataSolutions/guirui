import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import type { FinishRunInput } from "../../modules/standing-order/service"
import { addDays } from "../../utils/standing-order/dates"
import {
  StandingOrderEvents,
  type StandingOrderEventData,
} from "../../utils/standing-order/event-names"
import { RUN_REASONS, type Outcome } from "../../utils/standing-order/run-plan"
import type { RunContext } from "./run-context"

type EventName = (typeof StandingOrderEvents)[keyof typeof StandingOrderEvents]

const RETRY_AFTER_DAYS = 2
/** Payment statuses in which money is taken or on its way. */
const TAKEN = ["succeeded", "processing", "requires_capture"]

export const isTaken = (status: string): boolean => TAKEN.includes(status)

/**
 * Tells the rest of the system, after the writes. The state is already stored,
 * so a failing event bus is logged and does not fail the run.
 */
async function emit(
  { container, order, run }: RunContext,
  name: EventName,
  reason?: string,
): Promise<void> {
  const data: StandingOrderEventData = { id: order.id, run_id: run.id, ...(reason ? { reason } : {}) }
  try {
    await container.resolve(Modules.EVENT_BUS).emit({ name, data })
  } catch (error) {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`[Standing order] Run ${run.id}: ${name} was not emitted: ${(error as Error)?.message}`)
  }
}

const isUniqueConflict = (error: unknown): boolean =>
  /unique|already exists/i.test(String((error as Error)?.message))

async function finish(context: RunContext, input: Omit<FinishRunInput, "runId" | "today">) {
  const { service, run, today } = context
  const all = { ...input, runId: run.id, today }
  try {
    return await service.finishRun(all)
  } catch (error) {
    if (!isUniqueConflict(error)) {
      throw error
    }
    // Someone planned the next run at the same moment: it is found this time.
    return service.finishRun(all)
  }
}

/**
 * Cancels a payment that was never taken. Returns false when it turns out to be
 * taken or on its way, in which case the run may not end: it must be settled.
 */
async function releasePayment({ gateway, intent }: RunContext): Promise<boolean> {
  if (!gateway || !intent) {
    return true
  }
  const { status } = await gateway.cancel(intent.id)
  return !isTaken(status)
}

export async function succeed(context: RunContext, orderId: string): Promise<Outcome> {
  await finish(context, { run: { status: "succeeded", order_id: orderId, last_error: null } })
  return "adopt_order"
}

export async function skip(context: RunContext): Promise<Outcome> {
  if (!(await releasePayment(context))) {
    return null
  }
  await finish(context, { run: { status: "skipped" } })
  return "skip"
}

export async function hold(context: RunContext, reason: string): Promise<Outcome> {
  if (!(await releasePayment(context))) {
    return null
  }
  if (await finish(context, { run: { status: "held", last_error: reason } })) {
    await emit(context, StandingOrderEvents.Held, reason)
  }
  return "hold"
}

/** Stops the standing order: the card was declined twice, or the business is not approved. */
export async function pause(context: RunContext, reason: string): Promise<Outcome> {
  if (!(await releasePayment(context))) {
    return null
  }
  const status = reason === RUN_REASONS.declined ? "failed" : "held"
  if (await finish(context, { run: { status, last_error: reason }, pauseReason: reason })) {
    await emit(context, StandingOrderEvents.Paused, reason)
  }
  return "pause"
}

export async function needsAttention(context: RunContext, reason: string): Promise<Outcome> {
  const { run, intent, now } = context
  const refunded = intent?.refunded && !run.refunded_at ? { refunded_at: now } : {}
  if (
    await finish(context, { run: { status: "needs_attention", last_error: reason, ...refunded } })
  ) {
    await emit(context, StandingOrderEvents.NeedsAttention, reason)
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
  await emit(context, StandingOrderEvents.PaymentFailed, intent?.error ?? undefined)
  return "declined"
}
