import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../email/dispatch"
import { isWholesaleOrder } from "../utils/wholesale"
import { assignOrderCode } from "../workflows/order-code/ensure-order-code-workflow"
import {
  buildWholesaleOrderPlaced,
  type WholesaleOrderInput,
} from "../utils/wholesale-events"

/**
 * The wholesale counterpart of the retail order email: one "Wholesale Order
 * Placed" event with no retail review, help or product links.
 */
export default async function emailWholesaleOrderPlacedHandler({
  event,
  container,
  pluginOptions,
}: SubscriberArgs<{ id: string }>) {
  const { data } = event
  if (!(await isEmailDelivery({ event, container, pluginOptions }, DELIVERY_EVENT, { id: data.id }))) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  await assignOrderCode(container, data.id)

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "order_code.code",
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
    logger.warn(`[Email] Wholesale order ${data.id} missing customer email`)
    return
  }

  const company = order.customer?.employee?.company
  if (!company) {
    logger.warn(`[Email] Wholesale order ${data.id} missing customer company`)
    return
  }

  await dispatchServiceEmail(
    buildWholesaleOrderPlaced(order as WholesaleOrderInput, company.name ?? ""),
    container
  )
}

const DELIVERY_EVENT = "guirui.email.wholesale-order-placed"

export const config: SubscriberConfig = {
  event: ["order.placed", DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
