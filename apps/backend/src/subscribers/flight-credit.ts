import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, MathBN } from "@medusajs/framework/utils"
import {
  createPromotionsWorkflow,
  updateOrderWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  buildFlightCreditPromotion,
  flightCreditCode,
  flightItems,
} from "../utils/flight-credit"
import { dispatchKlaviyoEvent } from "../utils/klaviyo"
import { isWholesaleOrder } from "../utils/wholesale"

/** Actor recorded on the order change created by this subscriber. */
const SYSTEM_ACTOR_ID = "system"

type OrderLine = {
  variant_sku?: string | null
  unit_price: number | string
  quantity: number
}

/**
 * Buying the Fanjingshan Flight earns its full price back as a single-use code
 * for the next order. The code is derived from the order ID, so a redelivered
 * event never creates a second code.
 */
export default async function flightCreditHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "email",
      "currency_code",
      "metadata",
      "sales_channel.id",
      "sales_channel.metadata",
      "items.*",
    ],
    filters: { id: data.id },
  })

  // Wholesale orders earn no Flight credit. The code itself stays redeemable
  // in any channel (buildFlightCreditPromotion has no rules).
  if (isWholesaleOrder(order)) {
    return
  }

  const items = flightItems<OrderLine>(order?.items ?? [])
  if (!order?.email || items.length === 0) {
    return
  }

  const amount = MathBN.convert(
    MathBN.sum(
      ...items.map((item) => MathBN.mult(item.unit_price, item.quantity))
    )
  ).toNumber()
  const code = flightCreditCode(order.id)

  const { data: existing } = await query.graph({
    entity: "promotion",
    fields: ["id"],
    filters: { code },
  })

  if (existing.length === 0) {
    await createPromotionsWorkflow(container).run({
      input: {
        promotionsData: [
          buildFlightCreditPromotion(
            { id: order.id, email: order.email, currency_code: order.currency_code },
            amount,
            code
          ),
        ],
      },
    })
    logger.info(`[Flight credit] Created ${code} for order ${order.id}`)
  }

  const metadata = (order.metadata ?? {}) as Record<string, unknown>
  if (!metadata.flight_credit_code) {
    await updateOrderWorkflow(container).run({
      input: {
        id: order.id,
        user_id: SYSTEM_ACTOR_ID,
        metadata: { ...metadata, flight_credit_code: code },
      },
    })
  }

  await dispatchKlaviyoEvent({
    metricName: "Earned Flight Credit",
    profile: { email: order.email },
    properties: {
      Code: code,
      Amount: amount,
      Currency: order.currency_code,
      OrderId: order.id,
    },
    uniqueId: `flight-credit-${order.id}`,
  }, logger)
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
