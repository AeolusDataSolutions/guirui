import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../email/dispatch"
import { isWholesaleOrder } from "../utils/wholesale"
import {
  buildCanceledOrder,
  orderQueryFields,
  type OrderInput,
} from "../utils/lifecycle-payloads"

export default async function emailOrderCanceledHandler({
  event,
  container,
  pluginOptions,
}: SubscriberArgs<{ id: string }>) {
  const { data } = event
  if (!(await isEmailDelivery({ event, container, pluginOptions }, DELIVERY_EVENT, { id: data.id }))) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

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
    logger.warn(`[Email] Order ${data.id} not found or missing customer email`)
    return
  }

  await dispatchServiceEmail(buildCanceledOrder(order as OrderInput), container)
}

const DELIVERY_EVENT = "guirui.email.order-canceled"

export const config: SubscriberConfig = {
  event: ["order.canceled", DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
