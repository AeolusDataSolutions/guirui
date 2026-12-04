import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../email/dispatch"
import { isWholesaleOrder } from "../utils/wholesale"
import {
  buildExchangeCreated,
  orderQueryFields,
  type OrderInput,
} from "../utils/lifecycle-payloads"

export default async function emailExchangeCreatedHandler({
  event,
  container,
  pluginOptions,
}: SubscriberArgs<{ order_id: string; exchange_id: string }>) {
  const { data } = event
  if (!(await isEmailDelivery({ event, container, pluginOptions }, DELIVERY_EVENT, { order_id: data.order_id, exchange_id: data.exchange_id }))) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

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
    logger.warn(`[Email] Exchange ${data.exchange_id} or its order not found; skipping email`)
    return
  }

  await dispatchServiceEmail(buildExchangeCreated(order as OrderInput, exchange), container)
}

const DELIVERY_EVENT = "guirui.email.exchange-created"

export const config: SubscriberConfig = {
  event: ["order.exchange_created", DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
