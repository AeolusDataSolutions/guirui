import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../email/dispatch"
import { flightCreditCode, flightItems } from "../utils/flight-credit"
import { buildPlacedOrder, orderQueryFields, type OrderInput } from "../utils/lifecycle-payloads"
import { isWholesaleOrder } from "../utils/wholesale"

const DELIVERY_EVENT = "guirui.email.order-placed"

export default async function emailOrderPlacedHandler(args: SubscriberArgs<{ id: string }>) {
  const { event: { data }, container } = args
  if (!(await isEmailDelivery(args, DELIVERY_EVENT, { id: data.id }))) return

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [order] } = await query.graph({
    entity: "order",
    fields: orderQueryFields,
    filters: { id: data.id },
  })
  if (!order?.email || isWholesaleOrder(order)) return

  const orderInput = order as OrderInput
  const credit = flightItems(orderInput.items ?? []).length ? flightCreditCode(order.id) : undefined
  await dispatchServiceEmail(buildPlacedOrder(orderInput, {
    isFirstOrder: false,
    flightCreditCode: credit,
  }), container)
}

export const config: SubscriberConfig = {
  event: ["order.placed", DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
