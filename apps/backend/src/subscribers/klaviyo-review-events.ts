import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchKlaviyoEvent } from "../utils/klaviyo"
import { isWholesaleOrder } from "../utils/wholesale"
import { storefrontUrl } from "../utils/order-links"
import {
  buildReviewPublishedEvent,
  buildReviewSubmittedEvent,
  type ReviewEventReview,
} from "../modules/product-review/utils/review-events"

const DEFAULT_COUNTRY = "us"

/**
 * Turns product_review.submitted and product_review.published into the
 * "Submitted Review" and "Review Published" Klaviyo metrics. Only ids are
 * logged: review text and email never reach the logs.
 */
export default async function klaviyoReviewEventsHandler({
  event,
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const reviewId = event.data.id

  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [review],
    } = await query.graph({
      entity: "product_review",
      fields: [
        "id",
        "product_id",
        "order_id",
        "rating",
        "title",
        "body",
        "private_feedback",
        "verified_purchase",
        "email",
      ],
      filters: { id: reviewId },
    })
    if (!review) {
      logger.warn(`[Klaviyo] Review ${reviewId} not found for ${event.name}`)
      return
    }

    const {
      data: [order],
    } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "display_id",
        "shipping_address.country_code",
        "sales_channel.id",
        "sales_channel.metadata",
      ],
      filters: { id: review.order_id },
    })

    if (isWholesaleOrder(order)) {
      return
    }

    const {
      data: [product],
    } = await query.graph({
      entity: "product",
      fields: ["id", "title", "handle"],
      filters: { id: review.product_id },
    })

    const productName: string = product?.title ?? ""
    const reviewRecord: ReviewEventReview = {
      id: review.id,
      product_id: review.product_id,
      order_id: review.order_id,
      rating: review.rating,
      title: review.title ?? null,
      body: review.body ?? null,
      private_feedback: review.private_feedback ?? null,
      verified_purchase: review.verified_purchase,
    }
    const profile = { email: review.email as string }

    if (event.name === "product_review.submitted") {
      const built = buildReviewSubmittedEvent({
        review: reviewRecord,
        productName,
        orderNumber: order?.display_id != null ? Number(order.display_id) : null,
        adminBaseUrl: process.env.MEDUSA_BACKEND_URL || "http://localhost:9000",
      })
      await dispatchKlaviyoEvent(
        {
          metricName: built.metricName,
          profile,
          properties: built.properties,
          uniqueId: built.uniqueId,
        },
        logger
      )
      return
    }

    if (!product?.handle) {
      logger.warn(`[Klaviyo] Product ${review.product_id} has no handle; skipped Review Published`)
      return
    }
    const countryCode = order?.shipping_address?.country_code ?? DEFAULT_COUNTRY
    const built = buildReviewPublishedEvent({
      review: reviewRecord,
      productName,
      reviewUrl: storefrontUrl(`/products/${product.handle}#reviews`, countryCode),
    })
    await dispatchKlaviyoEvent(
      {
        metricName: built.metricName,
        profile,
        properties: built.properties,
        uniqueId: built.uniqueId,
      },
      logger
    )
  } catch (error) {
    logger.error(`[Klaviyo] Error processing ${event.name} for review ${reviewId}`, error as Error)
  }
}

export const config: SubscriberConfig = {
  event: ["product_review.submitted", "product_review.published"],
}
