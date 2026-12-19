import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { orderQueryFields, type Fulfillment, type OrderInput } from "../utils/lifecycle-payloads"
import { isWholesaleOrder } from "../utils/wholesale"
import type { WholesaleOrderInput } from "../utils/wholesale-events"
import { dispatchServiceEmail } from "./dispatch"
import type { EmailEventPayload } from "./payload"

const ORDER_FIELDS = [...orderQueryFields, "customer.first_name", "customer.employee.company.name"]

type Builders = {
  retail: (order: OrderInput, fulfillment: Fulfillment) => EmailEventPayload
  wholesale: (
    order: WholesaleOrderInput,
    fulfillment: Fulfillment,
    companyName?: string | null,
  ) => EmailEventPayload
}

/**
 * Emails the buyer about one fulfillment. Fulfillment events carry only its id,
 * so the order is found through the fulfillment's order link.
 */
export async function sendFulfillmentEmail(
  container: MedusaContainer,
  fulfillmentId: string,
  build: Builders,
): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [fulfillmentLink],
  } = await query.graph({
    entity: "fulfillment",
    fields: ["id", "order.id"],
    filters: { id: fulfillmentId },
  })

  const orderId = fulfillmentLink?.order?.id
  if (!orderId) {
    logger.warn(`[Email] Fulfillment ${fulfillmentId} has no order; skipping its email`)
    return
  }

  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: ORDER_FIELDS,
    filters: { id: orderId },
  })

  const fulfillment = (order?.fulfillments ?? []).find(
    (candidate) => candidate?.id === fulfillmentId
  )
  if (!order || !order.email || !fulfillment) {
    logger.warn(`[Email] Fulfillment ${fulfillmentId} not found on its order; skipping its email`)
    return
  }

  const payload = isWholesaleOrder(order)
    ? build.wholesale(
        order as WholesaleOrderInput,
        fulfillment as Fulfillment,
        order.customer?.employee?.company?.name,
      )
    : build.retail(order as OrderInput, fulfillment as Fulfillment)
  await dispatchServiceEmail(payload, container)
}
