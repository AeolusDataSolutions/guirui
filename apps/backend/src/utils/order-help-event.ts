import type { KlaviyoEventPayload } from "./klaviyo"
import { orderCommon, profileOf, type OrderInput } from "./lifecycle-payloads"

/**
 * Pure builder for the "Requested Order Help" Klaviyo metric. The common
 * order properties (including HelpURL) come from orderCommon, so every
 * order-scoped event carries the same keys.
 */

export type OrderHelpReason = "damaged" | "wrong_item" | "lost" | "other"

export function buildOrderHelpRequestedEvent(input: {
  request: { id: string; reason: OrderHelpReason; note: string }
  order: OrderInput
  itemNames: string[]
  photoCount: number
}): KlaviyoEventPayload {
  const { request, order } = input
  return {
    metricName: "Requested Order Help",
    profile: profileOf(order),
    properties: {
      ...orderCommon(order),
      Reference: request.id,
      Reason: request.reason,
      Note: request.note,
      ItemNames: input.itemNames,
      PhotoCount: input.photoCount,
    },
    uniqueId: `order-help-${request.id}`,
  }
}
