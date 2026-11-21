import { pendingFirst, toStoreReview, type ReviewRow } from "../utils/review-views"

const row: ReviewRow = {
  id: "prev_1",
  product_id: "prod_a",
  order_id: "order_1",
  customer_id: "cus_1",
  email: "buyer@example.com",
  display_name: "Sam",
  rating: 5,
  title: "Great",
  body: "Lovely and smooth",
  private_feedback: "Ship faster please",
  status: "approved",
  verified_purchase: true,
  reply_body: "Thanks Sam",
  replied_at: new Date("2026-11-01T00:00:00Z"),
  created_at: new Date("2026-10-30T00:00:00Z"),
}

describe("toStoreReview", () => {
  it("returns only the public fields", () => {
    expect(toStoreReview(row)).toEqual({
      id: "prev_1",
      product_id: "prod_a",
      display_name: "Sam",
      rating: 5,
      title: "Great",
      body: "Lovely and smooth",
      verified_purchase: true,
      reply_body: "Thanks Sam",
      replied_at: new Date("2026-11-01T00:00:00Z"),
      created_at: new Date("2026-10-30T00:00:00Z"),
    })
  })

  it("never exposes email, private feedback, order or customer ids", () => {
    const store = toStoreReview(row) as Record<string, unknown>
    expect(store).not.toHaveProperty("email")
    expect(store).not.toHaveProperty("private_feedback")
    expect(store).not.toHaveProperty("order_id")
    expect(store).not.toHaveProperty("customer_id")
    expect(store).not.toHaveProperty("status")
  })

  it("keeps null title, body and reply as null", () => {
    const view = toStoreReview({ ...row, title: null, body: null, reply_body: null, replied_at: null })
    expect(view.title).toBeNull()
    expect(view.body).toBeNull()
    expect(view.reply_body).toBeNull()
    expect(view.replied_at).toBeNull()
  })
})

describe("pendingFirst", () => {
  const pending = { ...row, id: "p1", status: "pending" as const }
  const approved = { ...row, id: "a1", status: "approved" as const }
  const rejected = { ...row, id: "r1", status: "rejected" as const }
  const pending2 = { ...row, id: "p2", status: "pending" as const }

  it("moves pending reviews to the front and keeps the order inside each group", () => {
    const sorted = pendingFirst([approved, pending, rejected, pending2])
    expect(sorted.map((r) => r.id)).toEqual(["p1", "p2", "a1", "r1"])
  })

  it("does not mutate the input", () => {
    const input = [approved, pending]
    pendingFirst(input)
    expect(input.map((r) => r.id)).toEqual(["a1", "p1"])
  })

  it("returns an empty array for no rows", () => {
    expect(pendingFirst([])).toEqual([])
  })
})
