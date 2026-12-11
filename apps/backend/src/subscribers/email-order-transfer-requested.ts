import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../email/dispatch"
import { isWholesaleOrder } from "../utils/wholesale"
import { buildOrderTransferRequested } from "../utils/order-transfer-event"

type TransferRequestedData = { id: string; order_change_id: string }

/**
 * Medusa emits order.transfer_requested but sends nothing itself. This sends
 * the order's email the link where the transfer is accepted or declined. The
 * token never reaches the logs.
 */
export default async function emailOrderTransferRequestedHandler({
  event,
  container,
  pluginOptions,
}: SubscriberArgs<TransferRequestedData>) {
  const { id: orderId, order_change_id: orderChangeId } = event.data
  if (
    !(await isEmailDelivery({ event, container, pluginOptions }, DELIVERY_EVENT, {
      id: orderId,
      order_change_id: orderChangeId,
    }))
  ) {
    return
  }
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: ["id", "display_id", "order_code.code", "email", "shipping_address.country_code", "sales_channel.metadata"],
    filters: { id: orderId },
  })
  const {
    data: [change],
  } = await query.graph({
    entity: "order_change",
    fields: ["id", "status", "change_type", "actions.action", "actions.details"],
    filters: { id: orderChangeId },
  })

  const action = change?.actions?.find((a) => String(a?.action) === "TRANSFER_CUSTOMER")
  const token = (action?.details as { token?: unknown } | null | undefined)?.token
  if (isWholesaleOrder(order)) return
  if (!order || change?.status !== "requested" || typeof token !== "string") {
    logger.warn(`[Email] Transfer request ${orderChangeId} for order ${orderId} has nothing to send`)
    return
  }

  const payload = buildOrderTransferRequested({ order, token, orderChangeId })
  if (!payload) {
    logger.warn(`[Email] Order ${orderId} has no email for its transfer request`)
    return
  }
  await dispatchServiceEmail(payload, container)
}

const DELIVERY_EVENT = "guirui.email.order-transfer-requested"

export const config: SubscriberConfig = {
  event: ["order.transfer_requested", DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
