import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { STANDING_ORDER_MODULE } from "../../modules/standing-order"
import type StandingOrderModuleService from "../../modules/standing-order/service"
import { addDays, todayIn } from "../../utils/standing-order/dates"
import { StandingOrderEvents, type StandingOrderEventData } from "../../utils/standing-order/event-names"
import { estimateRun, toldLines } from "../../utils/standing-order/estimate"
import { isEnabled } from "../../utils/standing-order/pricing"
import { isReminderDue } from "../../utils/standing-order/run-plan"
import { hold, type Ended } from "./finish-run"
import { defaultDeps, loadRun, type RunDeps } from "./run-context"
import { describeError } from "./run-errors"
import { whileRunLocked } from "./run-lock"

/** More than are ever due at once; Medusa lists 15 by default. */
const MAX_RUNS = 1000

export type Reminded = "reminded" | "hold" | "nothing"

/** What a run looks like again when its reminder is taken back. */
export const NOT_REMINDED = { reminded_at: null, told_amount: null, told_lines: null } as const

/**
 * Tells the buyer of a reminder stored on the run. Unlike other events it
 * throws when the event bus fails: a run is never charged without a reminder,
 * so the caller takes the stored reminder back.
 */
export async function announceReminder(container: MedusaContainer, { orderId, runId }: Ended): Promise<void> {
  const data: StandingOrderEventData = { id: orderId, run_id: runId, at: new Date().toISOString() }
  await container.resolve(Modules.EVENT_BUS).emit({ name: StandingOrderEvents.Reminder, data })
}

/**
 * Reminds the buyer of one run, if it is due. Under the run's lock, and read
 * again inside it, so two jobs at once send one reminder. The run stores what
 * the buyer is told, the lines and their total from one estimate: it ships those
 * lines and is never charged more. An edit takes the same lock, so it comes
 * before the estimate, or after it and tells the buyer again.
 *
 * A run that cannot go ahead is not announced. It is held, as a charge would
 * hold it, which tells the buyer and the owner and plans the next run.
 *
 * A reminder that cannot be announced is taken back: the run is scheduled
 * again with nothing told, so the next job reminds it, or it is held when it
 * comes to be charged.
 */
export async function remindRun(
  container: MedusaContainer,
  runId: string,
  now: Date,
  deps: RunDeps = defaultDeps(),
): Promise<Reminded> {
  return whileRunLocked(container, runId, async () => {
    const context = await loadRun(container, runId, now, deps)
    if (!context) {
      return "nothing"
    }
    const { service, run, order, customer, today } = context
    const due = isReminderDue({
      enabled: isEnabled(deps.env),
      orderStatus: order.status,
      runStatus: run.status,
      companyStatus: customer.companyStatus,
      skipNext: order.skip_next,
      shipOn: run.ship_on,
      today,
    })
    if (!due) {
      return "nothing"
    }

    const { total, problem, lines } = await estimateRun(container, order.id)
    if (problem) {
      await hold(context, problem)
      return "hold"
    }
    await service.updateStandingOrderRuns({
      id: run.id,
      status: "reminded",
      told_amount: total,
      told_lines: toldLines(lines) as never,
      reminded_at: now,
    })
    try {
      await announceReminder(container, { orderId: order.id, runId: run.id })
    } catch (error) {
      container
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(`[Standing order] Run ${run.id}: the reminder was not announced, so it was taken back: ${describeError(error)}`)
      await service.updateStandingOrderRuns({ id: run.id, status: "scheduled", ...NOT_REMINDED })
      return "nothing"
    }
    return "reminded"
  })
}

/** Scheduled runs whose reminder day has come and whose charge day has not. */
async function runIdsToRemind(container: MedusaContainer, now: Date): Promise<string[]> {
  const service: StandingOrderModuleService = container.resolve(STANDING_ORDER_MODULE)
  const today = todayIn(now)
  const runs = await service.listStandingOrderRuns(
    // Reminded from four days before shipping, charged the day before.
    { status: ["scheduled"], ship_on: { $gte: addDays(today, 2), $lte: addDays(today, 4) } } as never,
    { select: ["id"], order: { ship_on: "ASC" }, take: MAX_RUNS },
  )
  return runs.map(({ id }) => id)
}

/**
 * Reminds the runs that are due, one after the other. A reminder that fails is
 * logged and tried again at the next job, while the run is still in its window.
 */
export async function remindDueRuns(
  container: MedusaContainer,
  now: Date,
  remind: typeof remindRun = remindRun,
): Promise<void> {
  if (!isEnabled(process.env)) {
    return
  }
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  for (const id of await runIdsToRemind(container, now)) {
    try {
      const done = await remind(container, id, now)
      if (done !== "nothing") {
        logger.info(`[Standing order] Run ${id}: ${done}`)
      }
    } catch (error) {
      logger.error(`[Standing order] Run ${id} was not reminded: ${describeError(error)}`)
    }
  }
}
