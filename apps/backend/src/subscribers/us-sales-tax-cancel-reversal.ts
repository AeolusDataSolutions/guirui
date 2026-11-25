import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { isUsSalesTaxEnabled } from "../modules/us-sales-tax/constants"
import { refundsFromOrder } from "../modules/us-sales-tax/order-refunds"
import type { ReversalOrder } from "../modules/us-sales-tax/reversal"
import { reverseAndRecordRefunds } from "../modules/us-sales-tax/reversal-runner"
import { StripeTaxClient } from "../modules/us-sales-tax/stripe-tax-client"
import { setOrderMetadataWorkflow } from "../workflows/set-order-metadata"

/**
 * Reverses Stripe tax for the refunds a cancel created. Cancelling an order
 * refunds its captured payments through refundCapturedPaymentsWorkflow, which
 * does not emit payment.refunded, so us-sales-tax-reversal.ts never sees it.
 * Only order.canceled is emitted, and the refund rows already exist when this
 * runs. The refunds are read from the order's payments, and any refund already
 * reversed (for example by an earlier admin refund) is skipped.
 *
 * A cancel with no refund, such as an order whose payment was never captured,
 * reverses nothing: no money came back.
 *
 * The reversals are saved with setOrderMetadataWorkflow, not updateOrderWorkflow,
 * because the order is canceled by now and updateOrderWorkflow refuses that.
 *
 * Never throws: failures are logged and the cancel stands.
 */
export default async function usSalesTaxCancelReversalHandler({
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
      data: [order],
    } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "currency_code",
        "metadata",
        "payment_collections.payments.id",
        "payment_collections.payments.refunds.*",
      ],
      filters: { id: data.id },
    })

    if (!order) {
      logger.warn(`[us-sales-tax] order ${data.id} not found, nothing to reverse`)
      return
    }

    const refunds = refundsFromOrder(order)
    if (refunds.length === 0) {
      logger.debug(`[us-sales-tax] order ${data.id} was canceled without a refund, nothing to reverse`)
      return
    }

    await reverseAndRecordRefunds({
      orderId: data.id,
      refunds,
      queryOrder: async (id) => {
        const {
          data: [current],
        } = await query.graph({
          entity: "order",
          fields: ["id", "currency_code", "metadata"],
          filters: { id },
        })
        return current as unknown as ReversalOrder | undefined
      },
      saveMetadata: async (id, metadata) => {
        await setOrderMetadataWorkflow(container).run({ input: { id, metadata } })
      },
      engine: new StripeTaxClient({ apiKey: process.env.STRIPE_API_KEY ?? "" }),
      logger,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    logger.error(`[us-sales-tax] reversal failed for canceled order ${data.id}: ${message}`)
  }
}

export const config: SubscriberConfig = {
  event: "order.canceled",
}
