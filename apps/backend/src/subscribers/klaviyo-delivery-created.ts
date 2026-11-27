import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchKlaviyoEvent } from "../utils/klaviyo"
import { isWholesaleOrder } from "../utils/wholesale"
import {
  buildDeliveredOrder,
  orderQueryFields,
  type OrderInput,
} from "../utils/lifecycle-payloads"

/**
 * delivery.created carries only the fulfillment id, so the order is found
 * through the fulfillment's order link.
 */
export default async function klaviyoDeliveryCreatedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string; no_notification?: boolean }>) {
  if (data.no_notification === true) {
    return
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [fulfillmentLink],
    } = await query.graph({
      entity: "fulfillment",
      fields: ["id", "order.id"],
      filters: { id: data.id },
    })

    const orderId = fulfillmentLink?.order?.id
    if (!orderId) {
      logger.warn(`[Klaviyo] Fulfillment ${data.id} has no order; skipping delivered event`)
      return
    }

    const {
      data: [order],
    } = await query.graph({
      entity: "order",
      fields: orderQueryFields,
      filters: { id: orderId },
    })

    if (isWholesaleOrder(order)) {
      return
    }

    const fulfillment = (order?.fulfillments ?? []).find(
      (candidate) => candidate?.id === data.id
    )
    if (!order || !order.email || !fulfillment) {
      logger.warn(`[Klaviyo] Fulfillment ${data.id} not found on its order; skipping delivered event`)
      return
    }

    await dispatchKlaviyoEvent(buildDeliveredOrder(order as OrderInput, fulfillment), logger)
  } catch (error) {
    logger.error(`[Klaviyo] Error processing delivery.created for ${data.id}:`, error as any)
  }
}

export const config: SubscriberConfig = {
  event: "delivery.created",
}
