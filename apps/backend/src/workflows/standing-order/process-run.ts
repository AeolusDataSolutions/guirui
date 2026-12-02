import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { STANDING_ORDER_MODULE } from "../../modules/standing-order"
import type StandingOrderModuleService from "../../modules/standing-order/service"
import type { RunCartLine } from "../../utils/standing-order/run-cart"
import { nextStep, type NextStep, type Outcome } from "../../utils/standing-order/run-plan"
import { giveUp, hold, needsAttention, pause, scheduleRetry, skip, succeed } from "./finish-run"
import { defaultDeps, loadRun, type RunContext, type RunDeps } from "./run-context"
import { describeError } from "./run-errors"
import { factsOf } from "./run-facts"
import { whileRunLocked } from "./run-lock"
import { complete, confirm, createCart, createIntent, refund } from "./run-steps"

/** A run needs at most about half of these. The rest guards against a loop. */
const MAX_STEPS = 15

/** Takes one step. Null when there is more to do now. */
async function take(
  step: NextStep,
  context: RunContext,
  lines: readonly RunCartLine[],
): Promise<Outcome> {
  switch (step.do) {
    case "nothing":
      return "nothing"
    case "skip":
      return skip(context)
    case "hold":
      return hold(context, step.reason)
    case "pause":
      return pause(context, step.reason)
    case "declined":
      return scheduleRetry(context)
    case "needs_attention":
      return needsAttention(context, step.reason)
    case "adopt_order":
      return succeed(context, step.orderId)
    case "create_cart":
      return createCart(context, lines)
    case "create_intent":
      return createIntent(context)
    case "confirm":
      return confirm(context)
    case "complete":
      return complete(context)
    case "refund":
      return refund(context)
  }
}

async function drive(
  container: MedusaContainer,
  runId: string,
  clock: () => Date,
  deps: RunDeps,
): Promise<NextStep["do"]> {
  let last: NextStep["do"] = "nothing"
  for (let count = 0; count < MAX_STEPS; count += 1) {
    const context = await loadRun(container, runId, clock(), deps)
    if (!context) {
      return last
    }
    const { facts, lines } = await factsOf(context)
    const step = nextStep(facts)
    const outcome = await take(step, context, lines)
    if (outcome) {
      return outcome
    }
    last = step.do
  }
  throw new MedusaError(
    MedusaError.Types.UNEXPECTED_STATE,
    `Run ${runId} did not settle in ${MAX_STEPS} steps.`,
  )
}

/** Ends a run that keeps failing past its late limit, or returns null. */
async function endIfLate(
  container: MedusaContainer,
  runId: string,
  now: Date,
  error: unknown,
): Promise<Outcome> {
  try {
    return await giveUp(container, runId, now, error)
  } catch (failure) {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`[Standing order] Run ${runId} could not be ended: ${describeError(failure)}`)
    return null
  }
}

/** Keeps the reason on the run. Its state stays as it was. */
async function recordError(
  container: MedusaContainer,
  runId: string,
  error: unknown,
): Promise<void> {
  try {
    const service: StandingOrderModuleService = container.resolve(STANDING_ORDER_MODULE)
    await service.updateStandingOrderRuns({ id: runId, last_error: describeError(error) })
  } catch (failure) {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`[Standing order] Run ${runId}: the error was not stored: ${describeError(failure)}`)
  }
}

/**
 * Takes a run as far as it can go now: its cart, its payment, the charge, the
 * order. Returns the last step taken. Everything is read again before each step,
 * so it can stop anywhere and be called again, by two workers at once too:
 * - the run's lock lets one worker in at a time;
 * - only the payment stored on the run is ever confirmed, it is never replaced,
 *   and Stripe takes a payment at most once. The key of a confirm belongs to the
 *   run and the attempt, so even a worker whose lock was lost repeats the same
 *   charge and gets the same answer;
 * - Medusa places one order per cart.
 *
 * An error leaves the run as it is, for the next call, until the run is past
 * its late limit: then it ends, and the owner is told.
 *
 * `now` is when the call starts; each step sees it plus the time passed since,
 * so a fixed `now` in tests still moves on, and waiting for the lock does not
 * make a step's time stale.
 */
export async function processRun(
  container: MedusaContainer,
  runId: string,
  now: Date,
  deps: RunDeps = defaultDeps(),
): Promise<NextStep["do"]> {
  const started = Date.now()
  const clock = () => new Date(now.getTime() + Date.now() - started)
  return whileRunLocked(container, runId, async () => {
    try {
      return await drive(container, runId, clock, deps)
    } catch (error) {
      await recordError(container, runId, error)
      const ended = await endIfLate(container, runId, clock(), error)
      if (ended) {
        return ended
      }
      throw error
    }
  })
}
