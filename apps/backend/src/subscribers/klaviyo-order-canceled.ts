import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchKlaviyoEvent } from "../utils/klaviyo"
import { isWholesaleOrder } from "../utils/wholesale"
import {
  buildCanceledOrder,
  orderQueryFields,
  type OrderInput,
} from "../utils/lifecycle-payloads"

export default async function klaviyoOrderCanceledHandler({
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
      fields: orderQueryFields,
      filters: { id: data.id },
    })

    if (isWholesaleOrder(order)) {
      return
    }

    if (!order || !order.email) {
      logger.warn(`[Klaviyo] Order ${data.id} not found or missing customer email`)
      return
    }

    await dispatchKlaviyoEvent(buildCanceledOrder(order as OrderInput), logger)
  } catch (error) {
    logger.error(`[Klaviyo] Error processing order.canceled for ${data.id}:`, error as any)
  }
}

export const config: SubscriberConfig = {
  event: "order.canceled",
}
