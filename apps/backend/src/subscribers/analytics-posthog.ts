import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { captureServerEvent, isServerPostHogEnabled } from "../utils/posthog"
import { isWholesaleOrder } from "../utils/wholesale"

type OrderRecord = {
  id: string
  sales_channel?: { metadata?: { handle?: unknown } | null } | null
  items?: Array<{ id?: string; metadata?: Record<string, unknown> | null }> | null
  promotions?: Array<{ id?: string | null }> | null
}

export default async function analyticsOrderPlacedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  if (!isServerPostHogEnabled()) return

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const {
    data: [order],
  } = (await query.graph({
    entity: "order",
    fields: [
      "id",
      "sales_channel.metadata",
      "items.id",
      "items.metadata",
      "promotions.id",
    ],
    filters: { id: data.id },
  })) as { data: OrderRecord[] }

  if (!order) return

  await captureServerEvent(
    {
      recordId: order.id,
      event: "order_placed",
      channel: isWholesaleOrder(order) ? "wholesale" : "retail",
      hasPromotion: Boolean(order.promotions?.length),
      hasSubscription: order.items?.some(
        (item) => item.metadata?.is_subscription === true
      ) ?? false,
    },
    logger
  )
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "guirui.analytics.order-placed" },
}
