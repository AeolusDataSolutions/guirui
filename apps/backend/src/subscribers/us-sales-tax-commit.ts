import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateOrderWorkflow } from "@medusajs/medusa/core-flows"
import { commitOrderTax, type CommitOrder } from "../modules/us-sales-tax/commit"
import {
  ORDER_TRANSACTION_METADATA_KEY,
  isUsSalesTaxEnabled,
} from "../modules/us-sales-tax/constants"
import { StripeTaxClient } from "../modules/us-sales-tax/stripe-tax-client"

/** Actor recorded on the order change created by this subscriber. */
const SYSTEM_ACTOR_ID = "system"

const ORDER_FIELDS = [
  "id",
  "currency_code",
  "metadata",
  "tax_total",
  "shipping_address.*",
  "items.id",
  "items.quantity",
  "items.product_handle",
  "items.product_type",
  "items.total",
  "items.tax_total",
  "items.is_giftcard",
  "shipping_methods.id",
  "shipping_methods.total",
  "shipping_methods.tax_total",
]

/**
 * Commits the Stripe tax calculation for a placed US order, so it counts in
 * Stripe's tax reports. Never throws: a failure is logged and the order stands.
 */
export default async function usSalesTaxCommitHandler({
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
      fields: ORDER_FIELDS,
      filters: { id: data.id },
    })

    if (!order) {
      logger.warn(`[us-sales-tax] order ${data.id} not found, nothing to commit`)
      return
    }

    const result = await commitOrderTax({
      order: order as unknown as CommitOrder,
      engine: new StripeTaxClient({ apiKey: process.env.STRIPE_API_KEY ?? "" }),
      logger,
    })

    if (result.status !== "committed") {
      return
    }

    const metadata = (order.metadata ?? {}) as Record<string, unknown>
    await updateOrderWorkflow(container).run({
      input: {
        id: order.id,
        user_id: SYSTEM_ACTOR_ID,
        metadata: { ...metadata, [ORDER_TRANSACTION_METADATA_KEY]: result.transactionId },
      },
    })
    logger.info(
      `[us-sales-tax] committed order ${order.id} as ${result.transactionId} (${result.stripeTaxCents} cents of tax)`
    )
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    logger.error(`[us-sales-tax] commit failed for order ${data.id}: ${message}`)
  }
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
