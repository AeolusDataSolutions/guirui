import { reviewSortOrder } from "../utils/review-order"

describe("reviewSortOrder", () => {
  it("sorts by rating descending then created_at and id descending for -rating", () => {
    const order = reviewSortOrder("-rating")
    expect(Object.entries(order)).toEqual([
      ["rating", "DESC"],
      ["created_at", "DESC"],
      ["id", "DESC"],
    ])
  })

  it("sorts by rating ascending then created_at and id ascending for rating", () => {
    expect(Object.entries(reviewSortOrder("rating"))).toEqual([
      ["rating", "ASC"],
      ["created_at", "ASC"],
      ["id", "ASC"],
    ])
  })

  it("sorts by created_at descending for -created_at with id as the tiebreaker", () => {
    expect(Object.entries(reviewSortOrder("-created_at"))).toEqual([
      ["created_at", "DESC"],
      ["id", "DESC"],
    ])
  })

  it("sorts by created_at ascending for created_at", () => {
    expect(Object.entries(reviewSortOrder("created_at"))).toEqual([
      ["created_at", "ASC"],
      ["id", "ASC"],
    ])
  })
})
