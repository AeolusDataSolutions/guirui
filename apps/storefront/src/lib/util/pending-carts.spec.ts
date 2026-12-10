import { describe, expect, it } from "vitest"

import { advancePendingQueue, keepLivePendingCarts } from "./pending-carts"

describe("advancePendingQueue", () => {
  it("makes the next queued cart active and keeps the rest", () => {
    expect(advancePendingQueue(["a", "b", "c"], "a")).toEqual({
      nextCartId: "b",
      rest: ["c"],
    })
  })

  it("removes the completed id even when it is not first", () => {
    expect(advancePendingQueue(["a", "b", "c"], "b")).toEqual({
      nextCartId: "a",
      rest: ["c"],
    })
  })

  it("clears when the completed cart was the last queued", () => {
    expect(advancePendingQueue(["a"], "a")).toEqual({
      nextCartId: null,
      rest: [],
    })
  })

  it("clears for an empty queue and does not mutate the input", () => {
    expect(advancePendingQueue([], "x")).toEqual({ nextCartId: null, rest: [] })
    const queue = ["a", "b"]
    advancePendingQueue(queue, "a")
    expect(queue).toEqual(["a", "b"])
  })

  it("advances past an unrelated completed id like the old pop", () => {
    expect(advancePendingQueue(["a", "b"], "zzz")).toEqual({
      nextCartId: "a",
      rest: ["b"],
    })
  })
})

describe("keepLivePendingCarts", () => {
  const cart = (over: Record<string, unknown> = {}) => ({
    id: "c1",
    completed_at: null,
    items: [{ id: "li" }],
    ...over,
  })

  it("keeps open carts with items", () => {
    expect(keepLivePendingCarts([cart()], "other")).toHaveLength(1)
  })

  it("drops missing, completed, empty and the current order's cart", () => {
    const result = keepLivePendingCarts(
      [
        null,
        cart({ id: "done", completed_at: "2026-12-10" }),
        cart({ id: "empty", items: [] }),
        cart({ id: "noitems", items: undefined }),
        cart({ id: "this" }),
        cart({ id: "live" }),
      ],
      "this"
    )
    expect(result.map((c) => c.id)).toEqual(["live"])
  })
})
