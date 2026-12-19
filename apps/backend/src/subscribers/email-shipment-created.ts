import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../email/dispatch"
import { isWholesaleOrder } from "../utils/wholesale"
import {
  buildShippedOrder,
  orderQueryFields,
  type Fulfillment,
  type OrderInput,
} from "../utils/lifecycle-payloads"
import { buildWholesaleOrderShipped, type WholesaleOrderInput } from "../utils/wholesale-events"

const ORDER_FIELDS = [...orderQueryFields, "customer.first_name", "customer.employee.company.name"]

/**
 * shipment.created carries only the fulfillment id, so the order is found
 * through the fulfillment's order link.
 */
export default async function emailShipmentCreatedHandler({
  event,
  container,
  pluginOptions,
}: SubscriberArgs<{ id: string; no_notification?: boolean }>) {
  const { data } = event
  if (data.no_notification === true) {
    return
  }

  if (!(await isEmailDelivery({ event, container, pluginOptions }, DELIVERY_EVENT, { id: data.id, no_notification: data.no_notification }))) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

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
    logger.warn(`[Email] Fulfillment ${data.id} has no order; skipping shipped event`)
    return
  }

  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: ORDER_FIELDS,
    filters: { id: orderId },
  })

  const fulfillment = (order?.fulfillments ?? []).find(
    (candidate) => candidate?.id === data.id
  )
  if (!order || !order.email || !fulfillment) {
    logger.warn(`[Email] Fulfillment ${data.id} not found on its order; skipping shipped event`)
    return
  }

  if (isWholesaleOrder(order)) {
    await dispatchServiceEmail(
      buildWholesaleOrderShipped(
        order as WholesaleOrderInput,
        fulfillment as Fulfillment,
        order.customer?.employee?.company?.name,
      ),
      container,
    )
    return
  }

  await dispatchServiceEmail(buildShippedOrder(order as OrderInput, fulfillment), container)
}

const DELIVERY_EVENT = "guirui.email.shipment-created"

export const config: SubscriberConfig = {
  event: ["shipment.created", DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
