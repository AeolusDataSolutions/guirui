import { MedusaError } from "@medusajs/framework/utils"

/** Ratings at or below this value are flagged so support can follow up. */
export const LOW_RATING_THRESHOLD = 3

const MIN_RATING = 1
const MAX_RATING = 5

export type ReviewEventReview = {
  id: string
  product_id: string
  order_id: string
  rating: number
  title: string | null
  body: string | null
  private_feedback: string | null
  verified_purchase: boolean
}

export type KlaviyoReviewEvent = {
  metricName: string
  uniqueId: string
  properties: Record<string, unknown>
}

function assertRating(rating: number): void {
  if (!Number.isInteger(rating) || rating < MIN_RATING || rating > MAX_RATING) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `rating must be an integer from ${MIN_RATING} to ${MAX_RATING}`
    )
  }
}

function assertText(value: string, field: string): void {
  if (!value || value.trim() === "") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `${field} is required to build a review event`
    )
  }
}

/** Empty or whitespace-only text is treated as absent, so Klaviyo gets no blank fields. */
function optionalText(value: string | null): string | undefined {
  if (value === null || value.trim() === "") {
    return undefined
  }
  return value
}

export function buildReviewSubmittedEvent(input: {
  review: ReviewEventReview
  productName: string
  orderNumber: number | null
  adminBaseUrl: string
}): KlaviyoReviewEvent {
  const { review } = input
  assertRating(review.rating)
  const privateFeedback = optionalText(review.private_feedback)
  const adminBase = input.adminBaseUrl.replace(/\/+$/, "")

  return {
    metricName: "Submitted Review",
    uniqueId: `review-submitted-${review.id}`,
    properties: {
      ReviewId: review.id,
      ProductID: review.product_id,
      ProductName: input.productName,
      Rating: review.rating,
      Title: optionalText(review.title),
      Body: optionalText(review.body),
      HasPrivateFeedback: privateFeedback !== undefined,
      PrivateFeedback: privateFeedback,
      VerifiedPurchase: review.verified_purchase,
      OrderId: review.order_id,
      OrderNumber: input.orderNumber ?? undefined,
      AdminURL: `${adminBase}/app/reviews`,
      IsLowRating: review.rating <= LOW_RATING_THRESHOLD,
    },
  }
}

export function buildReviewPublishedEvent(input: {
  review: ReviewEventReview
  productName: string
  reviewUrl: string
}): KlaviyoReviewEvent {
  const { review } = input
  assertRating(review.rating)
  assertText(input.reviewUrl, "reviewUrl")

  return {
    metricName: "Review Published",
    uniqueId: `review-published-${review.id}`,
    properties: {
      ReviewId: review.id,
      ProductID: review.product_id,
      ProductName: input.productName,
      Rating: review.rating,
      ReviewURL: input.reviewUrl,
    },
  }
}
