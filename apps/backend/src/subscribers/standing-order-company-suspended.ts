import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { WholesaleEvents } from "../utils/wholesale"
import { pauseOrdersOfCompany } from "../workflows/standing-order/pause-for-company"

/**
 * Pauses the standing orders of a company that was suspended. Reinstating it
 * resumes nothing. A failure is logged and never rethrown.
 */
export default async function standingOrderCompanySuspendedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  try {
    await pauseOrdersOfCompany(container, data.id)
  } catch (error) {
    logger.error(
      `[Standing order] Could not pause the orders of company ${data.id}: ${(error as Error)?.message ?? error}`,
    )
  }
}

export const config: SubscriberConfig = {
  event: WholesaleEvents.Suspended,
}
