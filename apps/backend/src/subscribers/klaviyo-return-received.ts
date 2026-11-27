import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchKlaviyoEvent } from "../utils/klaviyo"
import { isWholesaleOrder } from "../utils/wholesale"
import {
  buildReturnReceived,
  orderQueryFields,
  type OrderInput,
} from "../utils/lifecycle-payloads"

export default async function klaviyoReturnReceivedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ order_id: string; return_id: string }>) {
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

    if (isWholesaleOrder(order)) {
      return
    }

    const ret = (order?.returns ?? []).find((candidate) => candidate?.id === data.return_id)
    if (!order || !order.email || !ret) {
      logger.warn(`[Klaviyo] Return ${data.return_id} or its order not found; skipping event`)
      return
    }

    await dispatchKlaviyoEvent(buildReturnReceived(order as OrderInput, ret), logger)
  } catch (error) {
    logger.error(`[Klaviyo] Error processing order.return_received for ${data.return_id}:`, error as any)
  }
}

export const config: SubscriberConfig = {
  event: "order.return_received",
}
