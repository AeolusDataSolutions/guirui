import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sendKlaviyoEvent } from "../utils/klaviyo"

export default async function klaviyoOrderPlacedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  if (!process.env.KLAVIYO_API_KEY) {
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
        "display_id",
        "email",
        "total",
        "currency_code",
        "items.*",
        "shipping_address.*",
        "billing_address.*",
      ],
      filters: {
        id: data.id,
      },
    })

    if (!order || !order.email) {
      logger.warn(`[Klaviyo] Order ${data.id} not found or missing customer email`)
      return
    }

    const items = (order.items || []).map((item: any) => ({
      ProductID: item.product_id,
      VariantID: item.variant_id,
      ItemName: item.title,
      Quantity: item.quantity,
      ItemPrice: item.unit_price,
    }))

    const success = await sendKlaviyoEvent({
      metricName: "Placed Order",
      profile: {
        email: order.email,
        first_name: order.shipping_address?.first_name || order.billing_address?.first_name,
        last_name: order.shipping_address?.last_name || order.billing_address?.last_name,
        phone_number: order.shipping_address?.phone || order.billing_address?.phone,
      },
      properties: {
        OrderId: order.id,
        OrderNumber: order.display_id,
        Items: items,
        ItemNames: items.map((i: any) => i.ItemName),
        ItemCount: items.reduce((acc: number, i: any) => acc + (i.Quantity || 1), 0),
        Currency: order.currency_code,
        TotalValue: order.total,
      },
      value: typeof order.total === "number" ? order.total : undefined,
      uniqueId: order.id,
    })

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
