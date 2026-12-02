import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { STANDING_ORDER_MODULE } from "../../modules/standing-order"
import type StandingOrderModuleService from "../../modules/standing-order/service"
import { addDays, todayIn } from "../../utils/standing-order/dates"
import { isEnabled } from "../../utils/standing-order/pricing"
import { OPEN_STATUSES } from "../../utils/standing-order/run-status"
import { processRun } from "./process-run"
import { describeError } from "./run-errors"

/** More than are ever due at once; Medusa lists 15 by default. */
const MAX_RUNS = 1000

/**
 * Open runs whose card is charged today or earlier, or whose retry is due. With
 * the switch off, only runs that were started: one may hold money already taken.
 */
async function dueRunIds(container: MedusaContainer, now: Date): Promise<string[]> {
  const service: StandingOrderModuleService = container.resolve(STANDING_ORDER_MODULE)
  const today = todayIn(now)
  const runs = await service.listStandingOrderRuns(
    {
      status: isEnabled(process.env) ? [...OPEN_STATUSES] : ["processing"],
      // The card is charged the day before shipping.
      $or: [{ ship_on: { $lte: addDays(today, 1) } }, { retry_on: { $lte: today } }],
    } as never,
    { select: ["id"], order: { ship_on: "ASC" }, take: MAX_RUNS },
  )
  return runs.map(({ id }) => id)
}

/**
 * Processes due runs one after the other. One that fails does not stop the rest.
 * Each run is given the time it starts at, not the job's.
 */
export async function processDueRuns(
  container: MedusaContainer,
  clock: () => Date = () => new Date(),
  process_: typeof processRun = processRun,
): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  for (const id of await dueRunIds(container, clock())) {
    try {
      const done = await process_(container, id, clock())
      if (done !== "nothing") {
        logger.info(`[Standing order] Run ${id}: ${done}`)
      }
    } catch (error) {
      logger.error(`[Standing order] Run ${id} failed: ${describeError(error)}`)
    }
  }
}
