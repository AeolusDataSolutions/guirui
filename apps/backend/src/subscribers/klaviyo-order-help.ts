import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchKlaviyoEvent } from "../utils/klaviyo"
import { isWholesaleOrder } from "../utils/wholesale"
import { buildOrderHelpRequestedEvent, type OrderHelpReason } from "../utils/order-help-event"
import { orderQueryFields, type OrderInput } from "../utils/lifecycle-payloads"

/** The string entries of a JSON list column; anything else reads as empty. */
function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : []
}

/**
 * Turns order_help_request.created into the "Requested Order Help" metric.
 * Only the request id is logged: the note and the email stay out of the logs.
 */
export default async function klaviyoOrderHelpHandler({
  event,
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const requestId = event.data.id

  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [record],
    } = await query.graph({
      entity: "order_help_request",
      fields: ["id", "order_id", "reason", "item_ids", "note", "photo_file_ids"],
      filters: { id: requestId },
    })
    if (!record) {
      logger.warn(`[Klaviyo] Order help request ${requestId} not found`)
      return
    }

    const {
      data: [order],
    } = await query.graph({
      entity: "order",
      fields: orderQueryFields,
      filters: { id: record.order_id },
    })
    if (isWholesaleOrder(order)) {
      return
    }
    if (!order || !order.email) {
      logger.warn(`[Klaviyo] Order ${record.order_id} not found for order help ${requestId}`)
      return
    }

    const itemIds = stringList(record.item_ids)
    const itemNames = (order.items ?? [])
      .flatMap((item) =>
        item && itemIds.includes(item.id) ? [item.product_title || item.title || ""] : []
      )
      .filter((name) => name !== "")

    const built = buildOrderHelpRequestedEvent({
      request: {
        id: record.id,
        reason: record.reason as OrderHelpReason,
        note: record.note,
      },
      order: order as OrderInput,
      itemNames,
      photoCount: Array.isArray(record.photo_file_ids) ? record.photo_file_ids.length : 0,
    })
    await dispatchKlaviyoEvent(
      {
        metricName: built.metricName,
        profile: built.profile,
        properties: built.properties,
        uniqueId: built.uniqueId,
      },
      logger
    )
  } catch (error) {
    logger.error(`[Klaviyo] Error processing order help request ${requestId}`, error as Error)
  }
}

export const config: SubscriberConfig = {
  event: "order_help_request.created",
}
