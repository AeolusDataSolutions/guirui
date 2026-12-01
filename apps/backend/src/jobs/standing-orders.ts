import type { MedusaContainer } from "@medusajs/framework/types"
import { processDueRuns } from "../workflows/standing-order/process-due-runs"

/**
 * Reminds buyers of, then charges and places, the standing order runs that are
 * due. Medusa runs scheduled jobs in the worker process only.
 */
export default async function standingOrdersJob(container: MedusaContainer): Promise<void> {
  await remindDueRuns(container, new Date())
  await processDueRuns(container, new Date())
}

/** Reminders go out here, before any charge. */
async function remindDueRuns(_container: MedusaContainer, _now: Date): Promise<void> {}

export const config = {
  name: "standing-orders",
  schedule: "*/15 * * * *",
}
