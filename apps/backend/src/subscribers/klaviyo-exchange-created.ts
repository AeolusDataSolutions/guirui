import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchKlaviyoEvent } from "../utils/klaviyo"
import { isWholesaleOrder } from "../utils/wholesale"
import {
  buildExchangeCreated,
  orderQueryFields,
  type OrderInput,
} from "../utils/lifecycle-payloads"

export default async function klaviyoExchangeCreatedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ order_id: string; exchange_id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [order],
    } = await query.graph({
      entity: "order",
      fields: orderQueryFields,
      filters: { id: data.order_id },
    })

    const {
      data: [exchange],
    } = await query.graph({
      entity: "order_exchange",
      fields: ["id", "additional_items.*", "additional_items.item.*"],
      filters: { id: data.exchange_id },
    })

    if (isWholesaleOrder(order)) {
      return
    }

    if (!order || !order.email || !exchange) {
      logger.warn(`[Klaviyo] Exchange ${data.exchange_id} or its order not found; skipping event`)
      return
    }

    await dispatchKlaviyoEvent(buildExchangeCreated(order as OrderInput, exchange), logger)
  } catch (error) {
    logger.error(`[Klaviyo] Error processing order.exchange_created for ${data.exchange_id}:`, error as any)
  }
}

export const config: SubscriberConfig = {
  event: "order.exchange_created",
}
