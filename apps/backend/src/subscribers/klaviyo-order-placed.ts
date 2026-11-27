import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { flightCreditCode, flightItems } from "../utils/flight-credit"
import { dispatchKlaviyoEvent } from "../utils/klaviyo"
import { filterRetailOrders, isWholesaleOrder } from "../utils/wholesale"
import {
  buildOrderedProducts,
  buildPlacedOrder,
  isFirstOrder,
  orderQueryFields,
  type OrderInput,
  type SameEmailOrder,
} from "../utils/lifecycle-payloads"

export default async function klaviyoOrderPlacedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [order],
    } = await query.graph({
      entity: "order",
      fields: orderQueryFields,
      filters: {
        id: data.id,
      },
    })

    if (isWholesaleOrder(order)) {
      return
    }

    if (!order || !order.email) {
      logger.warn(`[Klaviyo] Order ${data.id} not found or missing customer email`)
      return
    }

    const orderInput = order as OrderInput
    const { data: sameEmailOrders } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "created_at",
        "is_draft_order",
        "sales_channel.id",
        "sales_channel.metadata",
      ],
      filters: {
        email: order.email,
      },
    })
    const firstOrder = isFirstOrder(
      { id: order.id, created_at: orderInput.created_at },
      filterRetailOrders(sameEmailOrders) as SameEmailOrder[]
    )
    const hasFlight = flightItems(orderInput.items ?? []).length > 0

    const placed = buildPlacedOrder(orderInput, {
      isFirstOrder: firstOrder,
      flightCreditCode: hasFlight ? flightCreditCode(order.id) : null,
    })
    const orderedProducts = buildOrderedProducts(orderInput)

    const success = await dispatchKlaviyoEvent(placed, logger)

    // One "Ordered Product" event per line item lets Klaviyo replenishment
    // flows filter on SKU (tin vs pouch) and product.
    await Promise.all(orderedProducts.map((product) => dispatchKlaviyoEvent(product, logger)))

    if (success) {
      logger.info(`[Klaviyo] Successfully synced order ${order.display_id || order.id} to Klaviyo`)
    }
  } catch (error) {
    logger.error(`[Klaviyo] Error processing order.placed for ${data.id}:`, error as any)
  }
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
