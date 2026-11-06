import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { emitEventStep } from "@medusajs/medusa/core-flows"
import {
  PRODUCT_REVIEW_MODULE,
} from "../modules/product-review"
import type ProductReviewModuleService from "../modules/product-review/service"
import {
  checkReviewEligibility,
  eligibilityErrorType,
  toEligibilityOrder,
  type EligibilityAuth,
  type EligibilityOrder,
  type RawReviewOrder,
} from "../modules/product-review/utils/eligibility"

export type CreateProductReviewInput = {
  order_id: string
  product_id: string
  auth: EligibilityAuth
  rating: number
  title: string | null
  body: string | null
  display_name: string
  private_feedback: string | null
}

type EligibilityCheckInput = {
  order: EligibilityOrder
  product_id: string
  auth: EligibilityAuth
}

type EligibilityCheckResult = {
  variant_id: string | null
  email: string
  customer_id: string | null
}

type ReviewRecord = { id: string; status: "pending" | "approved" | "rejected" }

type CreateReviewStepInput = {
  order_id: string
  product_id: string
  variant_id: string | null
  email: string
  customer_id: string | null
  rating: number
  title: string | null
  body: string | null
  display_name: string
  private_feedback: string | null
}

export const loadReviewOrderStep = createStep(
  "load-review-order",
  async (input: { order_id: string }, { container }): Promise<StepResponse<EligibilityOrder>> => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "email",
        "customer_id",
        "status",
        "canceled_at",
        "items.product_id",
        "items.variant_id",
        "fulfillments.shipped_at",
        "fulfillments.canceled_at",
      ],
      filters: { id: input.order_id },
    })
    const order = data[0] as RawReviewOrder | undefined
    if (!order) {
      // Same message as a foreign order, so a guess reveals nothing.
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "You can only review products from your own orders"
      )
    }
    return new StepResponse(toEligibilityOrder(order))
  }
)

export const checkReviewEligibilityStep = createStep(
  "check-review-eligibility",
  async (input: EligibilityCheckInput, { container }): Promise<StepResponse<EligibilityCheckResult>> => {
    const service: ProductReviewModuleService = container.resolve(PRODUCT_REVIEW_MODULE)
    const existing = await service.listProductReviews(
      { order_id: input.order.id, product_id: input.product_id },
      { select: ["id"], take: 1 }
    )
    const result = checkReviewEligibility({
      order: input.order,
      productId: input.product_id,
      auth: input.auth,
      existing: existing.length > 0,
    })
    if (!result.ok) {
      throw new MedusaError(eligibilityErrorType(result.status), result.reason)
    }
    return new StepResponse({
      variant_id: result.variantId,
      email: input.order.email,
      customer_id: input.order.customer_id,
    })
  }
)

export const createProductReviewStep = createStep(
  "create-product-review",
  async (input: CreateReviewStepInput, { container }): Promise<StepResponse<ReviewRecord, string>> => {
    const service: ProductReviewModuleService = container.resolve(PRODUCT_REVIEW_MODULE)
    const review = await service.createProductReviews({
      ...input,
      status: "pending",
      verified_purchase: true,
    })
    return new StepResponse({ id: review.id, status: review.status }, review.id)
  },
  async (reviewId: string, { container }) => {
    const service: ProductReviewModuleService = container.resolve(PRODUCT_REVIEW_MODULE)
    await service.deleteProductReviews(reviewId)
  }
)

export const createProductReviewWorkflow = createWorkflow(
  "create-product-review",
  function (input: CreateProductReviewInput) {
    const order = loadReviewOrderStep({ order_id: input.order_id })

    const eligibility = checkReviewEligibilityStep({
      order,
      product_id: input.product_id,
      auth: input.auth,
    })

    const reviewInput = transform({ input, eligibility }, (data) => ({
      order_id: data.input.order_id,
      product_id: data.input.product_id,
      variant_id: data.eligibility.variant_id,
      email: data.eligibility.email,
      customer_id: data.eligibility.customer_id,
      rating: data.input.rating,
      title: data.input.title,
      body: data.input.body,
      display_name: data.input.display_name,
      private_feedback: data.input.private_feedback,
    }))

    const review = createProductReviewStep(reviewInput)

    const eventData = transform({ review }, (data) => ({ id: data.review.id }))
    emitEventStep({ eventName: "product_review.submitted", data: eventData })

    return new WorkflowResponse(review)
  }
)

export default createProductReviewWorkflow
