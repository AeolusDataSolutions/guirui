import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../email/dispatch"
import { isWholesaleOrder } from "../utils/wholesale"
import {
  buildClaimCreated,
  orderQueryFields,
  type OrderInput,
} from "../utils/lifecycle-payloads"

export default async function emailClaimCreatedHandler({
  event,
  container,
  pluginOptions,
}: SubscriberArgs<{ order_id: string; claim_id: string }>) {
  const { data } = event
  if (!(await isEmailDelivery({ event, container, pluginOptions }, DELIVERY_EVENT, { order_id: data.order_id, claim_id: data.claim_id }))) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: orderQueryFields,
    filters: { id: data.order_id },
  })

  const {
    data: [claim],
  } = await query.graph({
    entity: "order_claim",
    fields: ["id", "type", "claim_items.*", "claim_items.item.*"],
    filters: { id: data.claim_id },
  })

  if (isWholesaleOrder(order)) {
    return
  }

  if (!order || !order.email || !claim) {
    logger.warn(`[Email] Claim ${data.claim_id} or its order not found; skipping email`)
    return
  }

  await dispatchServiceEmail(buildClaimCreated(order as OrderInput, claim), container)
}

const DELIVERY_EVENT = "guirui.email.claim-created"

export const config: SubscriberConfig = {
  event: ["order.claim_created", DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
