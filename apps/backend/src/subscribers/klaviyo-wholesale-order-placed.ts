import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchKlaviyoEvent } from "../utils/klaviyo"
import { isWholesaleOrder } from "../utils/wholesale"
import {
  buildWholesaleOrderPlaced,
  type WholesaleOrderInput,
} from "../utils/wholesale-events"

/**
 * The wholesale counterpart of klaviyo-order-placed: one "Wholesale Order
 * Placed" event with no retail review, help or product links.
 */
export default async function klaviyoWholesaleOrderPlacedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [order],
    } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "display_id",
        "email",
        "currency_code",
        "total",
        "sales_channel.id",
        "sales_channel.metadata",
        "shipping_address.country_code",
        "items.*",
        "customer.employee.company.name",
      ],
      filters: { id: data.id },
    })

    if (!isWholesaleOrder(order)) {
      return
    }
    if (!order?.email) {
      logger.warn(`[Klaviyo] Wholesale order ${data.id} missing customer email`)
      return
    }

    const company = order.customer?.employee?.company
    if (!company) {
      logger.warn(`[Klaviyo] Wholesale order ${data.id} missing customer company`)
      return
    }

    await dispatchKlaviyoEvent(
      buildWholesaleOrderPlaced(order as WholesaleOrderInput, company.name ?? ""),
      logger
    )
  } catch (error) {
    logger.error(`[Klaviyo] Error processing wholesale order.placed for ${data.id}:`, error as any)
  }
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
