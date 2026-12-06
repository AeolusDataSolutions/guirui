import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { extractOrderAttribution, flattenAttribution } from "../utils/attribution"
import {
  captureServerEvent,
  isServerPostHogEnabled,
  pseudonymousDistinctId,
} from "../utils/posthog"
import { isWholesaleOrder } from "../utils/wholesale"

type OrderRecord = {
  id: string
  currency_code?: string | null
  total?: number | null
  subtotal?: number | null
  customer_id?: string | null
  email?: string | null
  metadata?: Record<string, unknown> | null
  sales_channel?: { metadata?: { handle?: unknown } | null } | null
  shipping_address?: { country_code?: string | null } | null
  items?: Array<{ id?: string; metadata?: Record<string, unknown> | null }> | null
  promotions?: Array<{ code?: string | null }> | null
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
      "currency_code",
      "total",
      "subtotal",
      "customer_id",
      "email",
      "metadata",
      "sales_channel.metadata",
      "shipping_address.country_code",
      "items.id",
      "items.metadata",
      "promotions.code",
    ],
    filters: { id: data.id },
  })) as { data: OrderRecord[] }

  if (!order) return

  const distinctId =
    order.customer_id ||
    (order.email ? pseudonymousDistinctId("guest", order.email) : order.id)
  const attribution = extractOrderAttribution(order.metadata)
  const items = order.items ?? []
  const promoCodes = (order.promotions ?? [])
    .map((p) => p.code)
    .filter((code): code is string => Boolean(code))

  await captureServerEvent(
    {
      distinctId,
      event: "order_placed",
      properties: {
        order_id: order.id,
        channel: isWholesaleOrder(order) ? "wholesale" : "retail",
        currency: order.currency_code ?? undefined,
        total: order.total ?? undefined,
        subtotal: order.subtotal ?? undefined,
        item_count: items.length,
        has_subscription: items.some(
          (item) => item.metadata?.is_subscription === true
        ),
        country_code: order.shipping_address?.country_code ?? undefined,
        promo_codes: promoCodes.length ? promoCodes : undefined,
        ...flattenAttribution(attribution),
      },
    },
    logger
  )
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "guirui.analytics.order-placed" },
}
