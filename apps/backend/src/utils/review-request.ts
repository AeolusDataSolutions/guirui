import type { EmailEventPayload } from "../email/payload"
import { formatOrderNumber } from "../modules/order-code/utils/format"
import { reviewUrl, signReviewLink } from "./order-links"
import { isWholesaleOrder, type SalesChannelLike } from "./wholesale"

const DAY_MS = 86_400_000
export const DEFAULT_REVIEW_DELAY_DAYS = 5
export const DEFAULT_REVIEW_LOOKBACK_DAYS = 30

export type ReviewRequestFulfillment = {
  delivered_at?: string | Date | null
  canceled_at?: string | Date | null
}

export type ReviewRequestLineItem = {
  product_id?: string | null
  product_title?: string | null
  title?: string | null
}

export type ReviewRequestOrder = {
  id: string
  display_id?: number | null
  order_code?: { code?: string | null } | null
  email?: string | null
  currency_code?: string | null
  canceled_at?: string | Date | null
  sales_channel?: SalesChannelLike
  shipping_address?: {
    first_name?: string | null
    country_code?: string | null
  } | null
  items?: (ReviewRequestLineItem | null | undefined)[] | null
  fulfillments?: (ReviewRequestFulfillment | null | undefined)[] | null
}

export function parseReviewDelayDays(
  env: NodeJS.ProcessEnv = process.env,
): number {
  const raw = env.REVIEW_REQUEST_DELAY_DAYS?.trim()
  if (!raw) return DEFAULT_REVIEW_DELAY_DAYS
  const parsed = Number.parseInt(raw, 10)
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_REVIEW_DELAY_DAYS
  return Math.min(parsed, 30)
}

function toTimestamp(value: string | Date | null | undefined): number | null {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  const ms = date.getTime()
  return Number.isFinite(ms) ? ms : null
}

/** Latest valid delivery timestamp across non-canceled fulfillments, or null. */
export function latestDeliveredAt(
  fulfillments?: (ReviewRequestFulfillment | null | undefined)[] | null,
): number | null {
  let latest: number | null = null
  for (const f of fulfillments ?? []) {
    if (!f || f.canceled_at) continue
    const ts = toTimestamp(f.delivered_at)
    if (ts !== null && (latest === null || ts > latest)) {
      latest = ts
    }
  }
  return latest
}

/**
 * True when a retail order was delivered at least `delayDays` ago (and within
 * `delayDays + lookbackDays` so ancient orders are never emailed).
 */
export function isReviewRequestEligible(
  order: ReviewRequestOrder,
  now: Date = new Date(),
  delayDays: number = DEFAULT_REVIEW_DELAY_DAYS,
  lookbackDays: number = DEFAULT_REVIEW_LOOKBACK_DAYS,
): boolean {
  if (order.canceled_at) return false
  if (isWholesaleOrder(order)) return false
  if (!order.email?.trim()) return false

  const deliveredMs = latestDeliveredAt(order.fulfillments)
  if (deliveredMs === null) return false

  const elapsedMs = now.getTime() - deliveredMs
  const minMs = delayDays * DAY_MS
  const maxMs = (delayDays + lookbackDays) * DAY_MS
  return elapsedMs >= minMs && elapsedMs <= maxMs
}

export function buildReviewRequestPayload(
  order: ReviewRequestOrder,
  reviewedProductIds: ReadonlySet<string> = new Set(),
): EmailEventPayload | null {
  const email = order.email?.trim()
  if (!email) return null

  const countryCode = order.shipping_address?.country_code?.trim().toLowerCase() || null
  const seen = new Set<string>()
  const reviewItems: { Title: string; ReviewURL: string }[] = []

  for (const item of order.items ?? []) {
    const productId = item?.product_id?.trim()
    if (!productId || seen.has(productId) || reviewedProductIds.has(productId)) {
      continue
    }
    seen.add(productId)

    const title = item?.product_title?.trim() || item?.title?.trim() || "your order"
    let url: string
    try {
      const token = signReviewLink({ orderId: order.id, productId, email })
      url = reviewUrl(token, countryCode)
    } catch {
      return null
    }
    reviewItems.push({ Title: title, ReviewURL: url })
  }

  if (reviewItems.length === 0) return null

  const orderNumber = formatOrderNumber(order)
  return {
    metricName: "Review Request",
    uniqueId: `review-request:${order.id}`,
    profile: {
      email,
      first_name: order.shipping_address?.first_name?.trim() || undefined,
    },
    properties: {
      OrderId: order.id,
      OrderNumber: orderNumber || undefined,
      Currency: order.currency_code?.trim().toUpperCase() || undefined,
      CountryCode: countryCode || undefined,
      ReviewItems: reviewItems,
    },
  }
}
