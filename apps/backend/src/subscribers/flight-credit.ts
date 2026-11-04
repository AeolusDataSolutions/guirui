import { createHash } from "crypto"
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, MathBN } from "@medusajs/framework/utils"
import { createPromotionsWorkflow } from "@medusajs/medusa/core-flows"
import { FLIGHT } from "../scripts/guirui-catalog"
import { sendKlaviyoEvent } from "../utils/klaviyo"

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
    fields: ["id", "email", "currency_code", "items.*"],
    filters: { id: data.id },
  })

  const flightItems = (order?.items ?? []).filter(
    (item) => item?.variant_sku === FLIGHT.sku
  )
  if (!order?.email || flightItems.length === 0) {
    return
  }

  const amount = MathBN.convert(
    MathBN.sum(
      ...flightItems.map((item) => MathBN.mult(item!.unit_price, item!.quantity))
    )
  ).toNumber()
  const code = `FLIGHT-${createHash("sha256")
    .update(order.id)
    .digest("hex")
    .slice(0, 8)
    .toUpperCase()}`

  const { data: existing } = await query.graph({
    entity: "promotion",
    fields: ["id"],
    filters: { code },
  })

  if (existing.length === 0) {
    await createPromotionsWorkflow(container).run({
      input: {
        promotionsData: [
          {
            code,
            type: "standard",
            status: "active",
            limit: 1,
            application_method: {
              type: "fixed",
              target_type: "order",
              allocation: "across",
              value: amount,
              currency_code: order.currency_code,
            },
            metadata: { source: "flight-credit", order_id: order.id, email: order.email },
          },
        ],
      },
    })
    logger.info(`[Flight credit] Created ${code} for order ${order.id}`)
  }

  await sendKlaviyoEvent({
    metricName: "Earned Flight Credit",
    profile: { email: order.email },
    properties: {
      Code: code,
      Amount: amount,
      Currency: order.currency_code,
      OrderId: order.id,
    },
    uniqueId: `flight-credit-${order.id}`,
  })
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
