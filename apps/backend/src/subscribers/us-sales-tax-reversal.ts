import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { isUsSalesTaxEnabled } from "../modules/us-sales-tax/constants"
import type { ReversalOrder, ReversalRefund } from "../modules/us-sales-tax/reversal"
import { reverseAndRecordRefunds } from "../modules/us-sales-tax/reversal-runner"
import { StripeTaxClient } from "../modules/us-sales-tax/stripe-tax-client"
import { setOrderMetadataWorkflow } from "../workflows/set-order-metadata"

/**
 * Reverses Stripe tax when a payment is refunded from the admin (the Refund
 * payment action). payment.refunded carries only the payment id, so the order
 * comes from the payment collection.
 *
 * Cancelling an order does NOT come through here: it refunds captured payments
 * with a workflow that never emits payment.refunded. That case is handled by
 * us-sales-tax-cancel-reversal.ts. Both share reverseAndRecordRefunds, and a
 * refund reversed by one is skipped by the other.
 *
 * The reversals are saved with setOrderMetadataWorkflow, not updateOrderWorkflow,
 * so a refund on an order that was canceled can still be recorded.
 *
 * Never throws: failures are logged and the refund stands.
 */
export default async function usSalesTaxReversalHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  if (!isUsSalesTaxEnabled(process.env)) {
    return
  }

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
      .map((refund): ReversalRefund => ({ id: refund.id, amount: refund.amount }))

    if (!orderId || refunds.length === 0) {
      logger.warn(`[us-sales-tax] payment ${data.id} has no order or refund, nothing to reverse`)
      return
    }

    await reverseAndRecordRefunds({
      orderId,
      refunds,
      queryOrder: async (id) => {
        const {
          data: [order],
        } = await query.graph({
          entity: "order",
          fields: ["id", "currency_code", "metadata"],
          filters: { id },
        })
        return order as unknown as ReversalOrder | undefined
      },
      saveMetadata: async (id, metadata) => {
        await setOrderMetadataWorkflow(container).run({ input: { id, metadata } })
      },
      engine: new StripeTaxClient({ apiKey: process.env.STRIPE_API_KEY ?? "" }),
      logger,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    logger.error(`[us-sales-tax] reversal failed for payment ${data.id}: ${message}`)
  }
}

export const config: SubscriberConfig = {
  event: "payment.refunded",
}
