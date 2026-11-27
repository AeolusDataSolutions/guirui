import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchKlaviyoEvent } from "../utils/klaviyo"
import { isWholesaleOrder } from "../utils/wholesale"
import {
  buildRefundedOrders,
  orderQueryFields,
  type OrderInput,
  type RefundInput,
} from "../utils/lifecycle-payloads"

/**
 * payment.refunded carries only the payment id. The order is found through the
 * payment collection. One Refunded Order event goes out per refund on the
 * payment, each keyed on its own refund id, so an event that arrives late can
 * never label the wrong refund.
 */
export default async function klaviyoPaymentRefundedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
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
      logger.warn(`[Klaviyo] Payment ${data.id} has no order or refund; skipping refunded event`)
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
      logger.warn(`[Klaviyo] Order ${orderId} not found or missing customer email; skipping refunded event`)
      return
    }

    for (const payload of buildRefundedOrders(order as OrderInput, refunds)) {
      await dispatchKlaviyoEvent(payload, logger)
    }
  } catch (error) {
    logger.error(`[Klaviyo] Error processing payment.refunded for ${data.id}:`, error as any)
  }
}

export const config: SubscriberConfig = {
  event: "payment.refunded",
}
