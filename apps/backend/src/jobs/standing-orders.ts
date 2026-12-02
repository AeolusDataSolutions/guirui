import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { remindDueRuns } from "../workflows/standing-order/remind-runs"
import { describeError } from "../workflows/standing-order/run-errors"
import { processDueRuns } from "../workflows/standing-order/process-due-runs"

/**
 * Reminds buyers of, then charges and places, the standing order runs that are
 * due. Medusa runs scheduled jobs in the worker process only. Reminders never
 * stop the charging that follows them.
 */
export default async function standingOrdersJob(container: MedusaContainer): Promise<void> {
  try {
    await remindDueRuns(container, new Date())
  } catch (error) {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`[Standing order] Reminders failed: ${describeError(error)}`)
  }
  await processDueRuns(container)
}

export const config = {
  name: "standing-orders",
  schedule: "*/15 * * * *",
}
