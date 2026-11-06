import { flightCreditCode, flightItems } from "./flight-credit"
import { toIsoOrNull } from "./guest-order-view"
import { trackingUrl } from "./tracking"

/**
 * Pure mapping for GET /store/orders/:id/post-purchase, which the confirmation
 * and account pages read. Medusa's store order route strips metadata and label
 * details, so this view carries just the flight credit code and tracking.
 * It never carries email, addresses or payment data.
 */

type DateInput = Date | string | null | undefined

export type PostPurchaseLabelInput = {
  tracking_number?: string | null
  tracking_url?: string | null
} | null

export type PostPurchaseFulfillmentInput = {
  id: string
  shipped_at?: DateInput
  delivered_at?: DateInput
  canceled_at?: DateInput
  labels?: PostPurchaseLabelInput[] | null
}

export type PostPurchaseOrderInput = {
  id: string
  metadata?: Record<string, unknown> | null
  items?: ({ variant_sku?: string | null } | null | undefined)[] | null
  fulfillments?: (PostPurchaseFulfillmentInput | null | undefined)[] | null
}

export type PostPurchaseLabelView = {
  tracking_number: string | null
  tracking_url: string | null
}

export type PostPurchaseFulfillmentView = {
  id: string
  shipped_at: string | null
  delivered_at: string | null
  canceled_at: string | null
  labels: PostPurchaseLabelView[]
}

export type PostPurchaseView = {
  flight_credit_code: string | null
  fulfillments: PostPurchaseFulfillmentView[]
}

/**
 * The stored code wins. Orders placed before the subscriber ran have none, so a
 * Flight item falls back to the derived code, which is the same value.
 */
export function flightCreditCodeFor(order: PostPurchaseOrderInput): string | null {
  const stored = order.metadata?.flight_credit_code
  if (typeof stored === "string" && stored.trim() !== "") {
    return stored
  }
  const items = order.items ?? []
  return flightItems(items).length > 0 ? flightCreditCode(order.id) : null
}

function toLabelView(label: NonNullable<PostPurchaseLabelInput>): PostPurchaseLabelView {
  const trackingNumber = label.tracking_number ?? null
  const url = trackingUrl({ tracking_number: trackingNumber, tracking_url: label.tracking_url })
  return { tracking_number: trackingNumber, tracking_url: url ?? null }
}

function toFulfillmentView(
  fulfillment: PostPurchaseFulfillmentInput
): PostPurchaseFulfillmentView {
  const labels = (fulfillment.labels ?? []).filter(
    (label): label is NonNullable<PostPurchaseLabelInput> => label != null
  )
  return {
    id: fulfillment.id,
    shipped_at: toIsoOrNull(fulfillment.shipped_at),
    delivered_at: toIsoOrNull(fulfillment.delivered_at),
    canceled_at: toIsoOrNull(fulfillment.canceled_at),
    labels: labels.map(toLabelView),
  }
}

export function toPostPurchaseView(order: PostPurchaseOrderInput): PostPurchaseView {
  const fulfillments = (order.fulfillments ?? []).filter(
    (fulfillment): fulfillment is PostPurchaseFulfillmentInput => fulfillment != null
  )
  return {
    flight_credit_code: flightCreditCodeFor(order),
    fulfillments: fulfillments.map(toFulfillmentView),
  }
}
