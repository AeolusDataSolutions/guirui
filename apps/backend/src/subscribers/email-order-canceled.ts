import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../email/dispatch"
import { isWholesaleOrder } from "../utils/wholesale"
import {
  buildCanceledOrder,
  orderQueryFields,
  type OrderInput,
} from "../utils/lifecycle-payloads"

export default async function emailOrderCanceledHandler({
  event,
  container,
  pluginOptions,
}: SubscriberArgs<{ id: string }>) {
  const { data } = event
  if (!(await isEmailDelivery({ event, container, pluginOptions }, DELIVERY_EVENT, { id: data.id }))) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: [...orderQueryFields, "metadata"],
    filters: { id: data.id },
  })

  if (isWholesaleOrder(order)) {
    return
  }

  if (!order || !order.email) {
    logger.warn(`[Email] Order ${data.id} not found or missing customer email`)
    return
  }

  // A renewal that fails before payment cancels its own order. The customer never
  // saw that order, so only the order the renewal kept gets a cancellation email.
  const renewalCycleId = order.metadata?.renewal_cycle_id
  if (typeof renewalCycleId === "string") {
    const { data: [cycle] } = await query.graph({
      entity: "renewal_cycle",
      fields: ["id", "generated_order_id"],
      filters: { id: renewalCycleId },
    })
    if (cycle && cycle.generated_order_id !== order.id) return

    // The pause job cancels the order of a renewal whose payment retries ended
    // without success. The customer gets one email for that, the pause email.
    const { data: [unrecovered] } = await query.graph({
      entity: "dunning_case",
      fields: ["id"],
      filters: { renewal_order_id: order.id, status: "unrecovered" },
    })
    if (unrecovered) return
  }

  await dispatchServiceEmail(buildCanceledOrder(order as OrderInput), container)
}

const DELIVERY_EVENT = "guirui.email.order-canceled"

export const config: SubscriberConfig = {
  event: ["order.canceled", DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
