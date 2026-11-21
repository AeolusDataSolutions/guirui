import { MedusaError } from "@medusajs/framework/utils"

export type ReviewStatus = "pending" | "approved" | "rejected"

export type ModerationReview = {
  status: ReviewStatus
  published_at: Date | string | null
  reject_reason: string | null
  reply_body: string | null
  replied_at: Date | string | null
}

export type ModerationAction =
  | { action: "approve" }
  | { action: "reject"; reject_reason: string }
  | { action: "reply"; reply_body: string }

export type ReviewUpdate = Partial<{
  status: ReviewStatus
  published_at: Date
  reject_reason: string
  reply_body: string
  replied_at: Date
}>

function toDate(value: Date | string | null): Date | null {
  if (value === null) {
    return null
  }
  return value instanceof Date ? value : new Date(value)
}

function requireText(value: string, field: string): string {
  const trimmed = value.trim()
  if (trimmed === "") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `${field} must not be empty`
    )
  }
  return trimmed
}

/**
 * Returns the column changes for a moderation action. Pure: the caller
 * persists the result. An approve on an already approved review returns an
 * empty object, so it never re-publishes.
 */
export function applyReviewAction(
  review: ModerationReview,
  action: ModerationAction,
  now: Date
): ReviewUpdate {
  switch (action.action) {
    case "approve":
      if (review.status === "approved") {
        return {}
      }
      return {
        status: "approved",
        published_at: toDate(review.published_at) ?? now,
      }
    case "reject":
      return {
        status: "rejected",
        reject_reason: requireText(action.reject_reason, "reject_reason"),
      }
    case "reply":
      return {
        reply_body: requireText(action.reply_body, "reply_body"),
        replied_at: now,
      }
    default:
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Unknown review action"
      )
  }
}

/**
 * A review is published once, the first time it becomes approved. Re-approval
 * after a rejection does not publish again, because published_at is already set.
 */
export function shouldEmitPublished(
  before: ModerationReview,
  after: ModerationReview
): boolean {
  return (
    after.status === "approved" &&
    before.status !== "approved" &&
    !before.published_at
  )
}
