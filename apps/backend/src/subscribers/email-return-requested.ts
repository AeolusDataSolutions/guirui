import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../email/dispatch"
import { isWholesaleOrder } from "../utils/wholesale"
import {
  buildReturnRequested,
  orderQueryFields,
  type OrderInput,
} from "../utils/lifecycle-payloads"

export default async function emailReturnRequestedHandler({
  event,
  container,
  pluginOptions,
}: SubscriberArgs<{ order_id: string; return_id: string }>) {
  const { data } = event
  if (!(await isEmailDelivery({ event, container, pluginOptions }, DELIVERY_EVENT, { order_id: data.order_id, return_id: data.return_id }))) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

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
    logger.warn(`[Email] Return ${data.return_id} or its order not found; skipping email`)
    return
  }

  await dispatchServiceEmail(buildReturnRequested(order as OrderInput, ret), container)
}

const DELIVERY_EVENT = "guirui.email.return-requested"

export const config: SubscriberConfig = {
  event: ["order.return_requested", DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
