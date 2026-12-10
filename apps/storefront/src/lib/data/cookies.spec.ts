import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

const jar = new Map<string, string>()
const set = vi.fn((name: string, value: string, opts?: { maxAge?: number }) => {
  if (opts?.maxAge === -1) jar.delete(name)
  else jar.set(name, value)
})
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
    set,
  }),
}))

import { advanceCartQueue, getPendingCartIds } from "./cookies"

beforeEach(() => {
  jar.clear()
  set.mockClear()
})

describe("advanceCartQueue", () => {
  it("activates the next queued cart and keeps the rest queued", async () => {
    jar.set("split_cart_ids", JSON.stringify(["a", "b", "c"]))
    await advanceCartQueue("a")
    expect(jar.get("_medusa_cart_id")).toBe("b")
    expect(await getPendingCartIds()).toEqual(["c"])
  })

  it("drops the completed id even when it is not first", async () => {
    jar.set("split_cart_ids", JSON.stringify(["a", "b", "c"]))
    await advanceCartQueue("b")
    expect(jar.get("_medusa_cart_id")).toBe("a")
    expect(await getPendingCartIds()).toEqual(["c"])
  })

  it("clears the queue when the last pending cart was completed", async () => {
    jar.set("split_cart_ids", JSON.stringify(["a", "b"]))
    await advanceCartQueue("a")
    expect(jar.get("_medusa_cart_id")).toBe("b")
    expect(jar.has("split_cart_ids")).toBe(false)
  })

  it("clears queue and cart cookie when nothing is queued", async () => {
    jar.set("_medusa_cart_id", "cart_1")
    jar.set("split_cart_ids", JSON.stringify(["cart_1"]))
    await advanceCartQueue("cart_1")
    expect(jar.has("split_cart_ids")).toBe(false)
    expect(jar.has("_medusa_cart_id")).toBe(false)
  })

  it("removes the cart cookie after an ordinary order with an empty queue", async () => {
    jar.set("_medusa_cart_id", "cart_1")
    await advanceCartQueue("cart_1")
    expect(jar.has("_medusa_cart_id")).toBe(false)
  })
})

describe("claimable order cookie", () => {
  it("round-trips the order and cart ids, httpOnly and lax for 24 hours", async () => {
    const { setClaimableOrder, getClaimableOrder } = await import("./cookies")
    await setClaimableOrder({ order_id: "order_1", cart_id: "cart_1" })
    expect(set).toHaveBeenCalledWith(
      "_guirui_claimable_order",
      JSON.stringify({ order_id: "order_1", cart_id: "cart_1" }),
      expect.objectContaining({ httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 })
    )
    expect(await getClaimableOrder()).toEqual({ order_id: "order_1", cart_id: "cart_1" })
  })

  it("reads malformed or incomplete values as nothing", async () => {
    const { getClaimableOrder } = await import("./cookies")
    jar.set("_guirui_claimable_order", "not json")
    expect(await getClaimableOrder()).toBeNull()
    jar.set("_guirui_claimable_order", JSON.stringify({ order_id: "order_1" }))
    expect(await getClaimableOrder()).toBeNull()
  })

  it("clears the cookie", async () => {
    const { clearClaimableOrder, getClaimableOrder } = await import("./cookies")
    jar.set("_guirui_claimable_order", JSON.stringify({ order_id: "o", cart_id: "c" }))
    await clearClaimableOrder()
    expect(await getClaimableOrder()).toBeNull()
  })
})
