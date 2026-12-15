import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail } from "../email/dispatch"
import { PRODUCT_REVIEW_MODULE } from "../modules/product-review"
import type ProductReviewModuleService from "../modules/product-review/service"
import {
  buildReviewRequestPayload,
  DEFAULT_REVIEW_LOOKBACK_DAYS,
  isReviewRequestEligible,
  parseReviewDelayDays,
  type ReviewRequestOrder,
} from "../utils/review-request"

const PAGE_SIZE = 100
const MAX_PAGES = 50
const DAY_MS = 86_400_000

const ORDER_FIELDS = [
  "id",
  "display_id",
  "order_code.code",
  "email",
  "currency_code",
  "canceled_at",
  "sales_channel.id",
  "sales_channel.metadata",
  "shipping_address.first_name",
  "shipping_address.country_code",
  "items.product_id",
  "items.product_title",
  "items.title",
  "fulfillments.delivered_at",
  "fulfillments.canceled_at",
]

/**
 * Daily job that sends a single post-delivery review request email to retail
 * buyers a few days after their order is marked delivered (default: 5 days,
 * configurable via REVIEW_REQUEST_DELAY_DAYS). Idempotency is enforced by
 * dispatchServiceEmail via `review-request:<order.id>`.
 */
export default async function postDeliveryReviewRequestJob(
  container: MedusaContainer,
): Promise<void> {
  if (process.env.SMTP_ENABLED !== "true") return

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const reviewService = container.resolve<ProductReviewModuleService>(PRODUCT_REVIEW_MODULE)

  const delayDays = parseReviewDelayDays()
  const now = new Date()
  // Only scan orders created within the last ~60 days to keep the query bounded.
  const createdSince = new Date(
    now.getTime() - (delayDays + DEFAULT_REVIEW_LOOKBACK_DAYS + 30) * DAY_MS,
  )

  for (let page = 0; page < MAX_PAGES; page++) {
    const { data } = await query.graph({
      entity: "order",
      fields: ORDER_FIELDS,
      filters: {
        created_at: { $gte: createdSince },
      },
      pagination: {
        take: PAGE_SIZE,
        skip: page * PAGE_SIZE,
        order: { created_at: "DESC" },
      },
    })

    const orders = data as unknown as ReviewRequestOrder[]
    for (const order of orders) {
      if (!isReviewRequestEligible(order, now, delayDays)) continue

      try {
        const existingReviews = await reviewService.listProductReviews({
          order_id: order.id,
        })
        const reviewedIds = new Set(
          existingReviews
            .map((r) => r.product_id)
            .filter((id): id is string => typeof id === "string" && id.length > 0),
        )

        const payload = buildReviewRequestPayload(order, reviewedIds)
        if (!payload) continue

        await dispatchServiceEmail(payload, container)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        logger.error(
          `[ReviewRequest] Failed to dispatch review request for order ${order.id}: ${message}`,
        )
      }
    }

    if (orders.length < PAGE_SIZE) return
  }
}

export const config = {
  name: "post-delivery-review-request",
  schedule: "0 16 * * *", // Daily at 16:00 UTC
}
