import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchKlaviyoEvent } from "../utils/klaviyo"
import { isWholesaleOrder } from "../utils/wholesale"
import {
  buildClaimCreated,
  orderQueryFields,
  type OrderInput,
} from "../utils/lifecycle-payloads"

export default async function klaviyoClaimCreatedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ order_id: string; claim_id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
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
      logger.warn(`[Klaviyo] Claim ${data.claim_id} or its order not found; skipping event`)
      return
    }

    await dispatchKlaviyoEvent(buildClaimCreated(order as OrderInput, claim), logger)
  } catch (error) {
    logger.error(`[Klaviyo] Error processing order.claim_created for ${data.claim_id}:`, error as any)
  }
}

export const config: SubscriberConfig = {
  event: "order.claim_created",
}
