import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmails, isEmailDelivery } from "../email/dispatch"
import { isWholesaleOrder } from "../utils/wholesale"
import {
  buildRefundedOrders,
  orderQueryFields,
  type OrderInput,
  type RefundInput,
} from "../utils/lifecycle-payloads"

/**
 * payment.refunded carries only the payment id. The order is found through the
 * payment collection. One refund email goes out per refund on the
 * payment, each keyed on its own refund id, so an event that arrives late can
 * never label the wrong refund.
 */
export default async function emailPaymentRefundedHandler({
  event,
  container,
  pluginOptions,
}: SubscriberArgs<{ id: string }>) {
  const { data } = event
  if (!(await isEmailDelivery({ event, container, pluginOptions }, DELIVERY_EVENT, { id: data.id }))) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [payment],
  } = await query.graph({
    entity: "payment",
    fields: ["id", "refunds.*", "payment_collection.order.id"],
    filters: { id: data.id },
  })

  const orderId = payment?.payment_collection?.order?.id
  const refunds = (payment?.refunds ?? [])
    .filter((refund) => refund != null)
    .map((refund): RefundInput => ({
      id: refund.id,
      amount: refund.amount,
      created_at: refund.created_at,
    }))

  if (!orderId || refunds.length === 0) {
    logger.warn(`[Email] Payment ${data.id} has no order or refund; skipping refunded event`)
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

  if (!order || !order.email) {
    logger.warn(`[Email] Order ${orderId} not found or missing customer email; skipping refunded event`)
    return
  }

  await dispatchServiceEmails(buildRefundedOrders(order as OrderInput, refunds), container)
}

const DELIVERY_EVENT = "guirui.email.payment-refunded"

export const config: SubscriberConfig = {
  event: ["payment.refunded", DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
