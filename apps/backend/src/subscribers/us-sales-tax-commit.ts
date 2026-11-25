import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { CommitOrder } from "../modules/us-sales-tax/commit"
import { commitAndRecordOrderTax } from "../modules/us-sales-tax/commit-runner"
import { isUsSalesTaxEnabled } from "../modules/us-sales-tax/constants"
import { StripeTaxClient } from "../modules/us-sales-tax/stripe-tax-client"
import { setOrderMetadataWorkflow } from "../workflows/set-order-metadata"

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
 *
 * The transaction id is saved with setOrderMetadataWorkflow, not
 * updateOrderWorkflow, because the order may already be canceled by the time
 * the two Stripe calls finish, and updateOrderWorkflow refuses canceled
 * orders. The order's metadata is read again just before saving, because
 * flight-credit.ts writes the same field on order.placed.
 */
export default async function usSalesTaxCommitHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  if (!isUsSalesTaxEnabled(process.env)) {
    return
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const readOrder = async (fields: string[]) => {
    const {
      data: [order],
    } = await query.graph({ entity: "order", fields, filters: { id: data.id } })
    return order
  }

  await commitAndRecordOrderTax({
    orderId: data.id,
    loadOrder: async () => (await readOrder(ORDER_FIELDS)) as unknown as CommitOrder | undefined,
    loadMetadata: async () => {
      const order = await readOrder(["id", "metadata"])
      return order && { metadata: (order.metadata ?? null) as Record<string, unknown> | null }
    },
    saveMetadata: async (id, metadata) => {
      await setOrderMetadataWorkflow(container).run({ input: { id, metadata } })
    },
    engine: new StripeTaxClient({ apiKey: process.env.STRIPE_API_KEY ?? "" }),
    logger,
  })
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
