import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { emitEventStep } from "@medusajs/medusa/core-flows"
import { PRODUCT_REVIEW_MODULE } from "../modules/product-review"
import type ProductReviewModuleService from "../modules/product-review/service"
import {
  applyReviewAction,
  shouldEmitPublished,
  type ModerationAction,
  type ReviewUpdate,
} from "../modules/product-review/utils/moderation"

export type UpdateProductReviewInput = {
  review_id: string
  action: ModerationAction
}

type ReviewSnapshot = {
  id: string
  status: "pending" | "approved" | "rejected"
  published_at: Date | null
  reject_reason: string | null
  reply_body: string | null
  replied_at: Date | null
}

type PlannedAction = {
  update: ReviewUpdate
  shouldEmit: boolean
}

export const retrieveProductReviewStep = createStep(
  "retrieve-product-review",
  async (input: { review_id: string }, { container }) => {
    const service: ProductReviewModuleService = container.resolve(PRODUCT_REVIEW_MODULE)
    const review = await service.retrieveProductReview(input.review_id)
    return new StepResponse<ReviewSnapshot>({
      id: review.id,
      status: review.status,
      published_at: review.published_at,
      reject_reason: review.reject_reason,
      reply_body: review.reply_body,
      replied_at: review.replied_at,
    })
  }
)

export const planReviewActionStep = createStep(
  "plan-review-action",
  async (
    input: { review: ReviewSnapshot; action: ModerationAction }
  ): Promise<StepResponse<PlannedAction>> => {
    const now = new Date()
    const update = applyReviewAction(input.review, input.action, now)
    const after = { ...input.review, ...update }
    return new StepResponse({
      update,
      shouldEmit: shouldEmitPublished(input.review, after),
    })
  }
)

export const updateProductReviewStep = createStep(
  "update-product-review",
  async (
    input: { id: string; update: ReviewUpdate; previous: ReviewSnapshot },
    { container }
  ) => {
    const service: ProductReviewModuleService = container.resolve(PRODUCT_REVIEW_MODULE)
    const updated = await service.updateProductReviews({ id: input.id, ...input.update })
    return new StepResponse(updated, input.previous)
  },
  async (previous: ReviewSnapshot, { container }) => {
    const service: ProductReviewModuleService = container.resolve(PRODUCT_REVIEW_MODULE)
    await service.updateProductReviews(previous)
  }
)

export const updateProductReviewWorkflow = createWorkflow(
  "update-product-review",
  function (input: UpdateProductReviewInput) {
    const retrieveInput = transform({ input }, (data) => ({
      review_id: data.input.review_id,
    }))
    const review = retrieveProductReviewStep(retrieveInput)

    const planInput = transform({ input, review }, (data) => ({
      review: data.review,
      action: data.input.action,
    }))
    const plan = planReviewActionStep(planInput)

    const updateInput = transform({ input, plan, review }, (data) => ({
      id: data.input.review_id,
      update: data.plan.update,
      previous: data.review,
    }))
    const updated = updateProductReviewStep(updateInput)

    const emitCondition = transform({ plan }, (data) => data.plan.shouldEmit)
    when({ emitCondition }, (data) => data.emitCondition === true).then(() => {
      const eventData = transform({ input }, (data) => ({ id: data.input.review_id }))
      emitEventStep({ eventName: "product_review.published", data: eventData })
    })

    return new WorkflowResponse(updated)
  }
)

export default updateProductReviewWorkflow
