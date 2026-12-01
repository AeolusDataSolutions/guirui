import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStandingOrderFromOrder } from "../workflows/standing-order/create-from-order"

/**
 * Starts the standing order a wholesale buyer asked for on the cart. A failure
 * is logged and never rethrown: the order is already placed and must stand,
 * as in the Klaviyo and US sales tax order.placed handlers.
 */
export default async function standingOrderOrderPlacedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  try {
    const id = await createStandingOrderFromOrder(container, data.id)
    if (id) {
      logger.info(`[Standing order] Started ${id} from order ${data.id}`)
    }
  } catch (error) {
    logger.error(
      `[Standing order] Could not start one from order ${data.id}: ${(error as Error)?.message ?? error}`,
    )
  }
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
