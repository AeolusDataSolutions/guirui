import { MedusaError } from "@medusajs/framework/utils"
import {
  applyReviewAction,
  shouldEmitPublished,
  type ModerationAction,
  type ModerationReview,
} from "../utils/moderation"

const NOW = new Date("2026-11-05T12:00:00Z")
const EARLIER = new Date("2026-10-01T08:00:00Z")

function review(overrides: Partial<ModerationReview> = {}): ModerationReview {
  return {
    status: "pending",
    published_at: null,
    reject_reason: null,
    reply_body: null,
    replied_at: null,
    ...overrides,
  }
}

function expectInvalidData(fn: () => unknown) {
  try {
    fn()
  } catch (error) {
    expect(error).toBeInstanceOf(MedusaError)
    expect((error as MedusaError).type).toBe(MedusaError.Types.INVALID_DATA)
    return
  }
  throw new Error("expected INVALID_DATA to be thrown")
}

describe("applyReviewAction approve", () => {
  it("approves a pending review and sets published_at once", () => {
    const update = applyReviewAction(review(), { action: "approve" }, NOW)
    expect(update).toEqual({ status: "approved", published_at: NOW })
  })

  it("keeps the original published_at when a previously published review is approved again", () => {
    const current = review({ status: "rejected", published_at: EARLIER, reject_reason: "spam" })
    const update = applyReviewAction(current, { action: "approve" }, NOW)
    expect(update).toEqual({ status: "approved", published_at: EARLIER })
  })

  it("is a no-op on an already approved review", () => {
    const current = review({ status: "approved", published_at: EARLIER })
    expect(applyReviewAction(current, { action: "approve" }, NOW)).toEqual({})
  })
})

describe("applyReviewAction reject", () => {
  it("rejects a pending review with a trimmed reason", () => {
    const update = applyReviewAction(
      review(),
      { action: "reject", reject_reason: "  Off topic  " },
      NOW
    )
    expect(update).toEqual({ status: "rejected", reject_reason: "Off topic" })
  })

  it("throws INVALID_DATA when the reason is empty", () => {
    expectInvalidData(() =>
      applyReviewAction(review(), { action: "reject", reject_reason: "" }, NOW)
    )
  })

  it("throws INVALID_DATA when the reason is only whitespace", () => {
    expectInvalidData(() =>
      applyReviewAction(review(), { action: "reject", reject_reason: "   " }, NOW)
    )
  })

  it("can reject an approved review and keeps published_at", () => {
    const current = review({ status: "approved", published_at: EARLIER })
    const update = applyReviewAction(
      current,
      { action: "reject", reject_reason: "Policy" },
      NOW
    )
    expect(update).toEqual({ status: "rejected", reject_reason: "Policy" })
    expect(update).not.toHaveProperty("published_at")
  })
})

describe("applyReviewAction reply", () => {
  it("sets reply_body and replied_at on a pending review", () => {
    const update = applyReviewAction(
      review(),
      { action: "reply", reply_body: "Thanks for the feedback" },
      NOW
    )
    expect(update).toEqual({ reply_body: "Thanks for the feedback", replied_at: NOW })
  })

  it("leaves the status unchanged", () => {
    const update = applyReviewAction(
      review({ status: "rejected" }),
      { action: "reply", reply_body: "Sorry" },
      NOW
    )
    expect(update).not.toHaveProperty("status")
  })

  it("can reply to an approved review", () => {
    const update = applyReviewAction(
      review({ status: "approved", published_at: EARLIER }),
      { action: "reply", reply_body: "Glad you enjoyed it" },
      NOW
    )
    expect(update).toEqual({ reply_body: "Glad you enjoyed it", replied_at: NOW })
  })

  it("throws INVALID_DATA when the reply is blank", () => {
    expectInvalidData(() =>
      applyReviewAction(review(), { action: "reply", reply_body: "  " }, NOW)
    )
  })

  it("trims the reply body before storing it", () => {
    const update = applyReviewAction(
      review(),
      { action: "reply", reply_body: " Hi " },
      NOW
    )
    expect(update).toMatchObject({ reply_body: "Hi" })
  })
})

describe("applyReviewAction unknown action", () => {
  it("throws INVALID_DATA for an action it does not know", () => {
    expectInvalidData(() =>
      applyReviewAction(review(), { action: "delete" } as unknown as ModerationAction, NOW)
    )
  })
})

describe("shouldEmitPublished", () => {
  it("is true when a pending review becomes approved for the first time", () => {
    const before = review()
    const after = { ...before, ...applyReviewAction(before, { action: "approve" }, NOW) }
    expect(shouldEmitPublished(before, after)).toBe(true)
  })

  it("is true when a rejected review is approved and was never published", () => {
    const before = review({ status: "rejected", reject_reason: "x" })
    const after = { ...before, ...applyReviewAction(before, { action: "approve" }, NOW) }
    expect(shouldEmitPublished(before, after)).toBe(true)
  })

  it("is false when an already approved review is approved again", () => {
    const before = review({ status: "approved", published_at: EARLIER })
    const after = { ...before, ...applyReviewAction(before, { action: "approve" }, NOW) }
    expect(shouldEmitPublished(before, after)).toBe(false)
  })

  it("is false when a previously published review is re-approved after rejection", () => {
    const before = review({ status: "rejected", published_at: EARLIER, reject_reason: "x" })
    const after = { ...before, ...applyReviewAction(before, { action: "approve" }, NOW) }
    expect(shouldEmitPublished(before, after)).toBe(false)
  })

  it("is false for rejects and replies", () => {
    const before = review()
    const rejected = { ...before, ...applyReviewAction(before, { action: "reject", reject_reason: "x" }, NOW) }
    const replied = { ...before, ...applyReviewAction(before, { action: "reply", reply_body: "y" }, NOW) }
    expect(shouldEmitPublished(before, rejected)).toBe(false)
    expect(shouldEmitPublished(before, replied)).toBe(false)
  })
})
