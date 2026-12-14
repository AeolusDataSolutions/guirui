import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  redirect: vi.fn(),
  setClaimableOrder: vi.fn(),
  advanceCartQueue: vi.fn(),
  revalidateTag: vi.fn(),
}))

vi.mock("server-only", () => ({}))
vi.mock("@lib/config", () => ({ sdk: { client: { fetch: mocks.fetch } } }))
vi.mock("./cookies", () => ({
  getAuthHeaders: async () => ({}),
  getCartId: async () => "cart_1",
  getCacheTag: async (tag: string) => tag,
  setClaimableOrder: (...args: unknown[]) => mocks.setClaimableOrder(...args),
  advanceCartQueue: (...args: unknown[]) => mocks.advanceCartQueue(...args),
}))
vi.mock("next/cache", () => ({ revalidateTag: mocks.revalidateTag }))
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }))

import { placeMixedSubscriptionOrder } from "./subscriptions"

const completedOrder = {
  type: "order",
  order: {
    id: "order_2",
    shipping_address: { country_code: "CA" },
  },
  subscriptions: [{ id: "sub_1" }, { id: "sub_2" }],
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.fetch.mockImplementation(async (path: unknown) => {
    if (String(path).includes("complete-with-subscriptions")) {
      return completedOrder
    }
    return {
      cart: { id: "cart_1", shipping_address: { country_code: "ca" } },
    }
  })
})

describe("placeMixedSubscriptionOrder", () => {
  it("completes through the mixed route once and redirects without a subscription id", async () => {
    await placeMixedSubscriptionOrder("cart_1")

    expect(mocks.fetch).toHaveBeenCalledWith(
      "/store/carts/cart_1/complete-with-subscriptions",
      expect.objectContaining({ method: "POST", body: {} })
    )
    expect(mocks.redirect).toHaveBeenCalledWith(
      "/ca/order/order_2/confirmed"
    )
    const endpoint = String(mocks.fetch.mock.calls.at(-1)?.[0] ?? "")
    expect(endpoint.endsWith("/subscribe")).toBe(false)
  })

  it("claims the guest order and clears the cart cookie like the single path", async () => {
    await placeMixedSubscriptionOrder("cart_1")

    expect(mocks.setClaimableOrder).toHaveBeenCalledWith({
      order_id: "order_2",
      cart_id: "cart_1",
    })
    expect(mocks.advanceCartQueue).toHaveBeenCalledWith("cart_1")
  })

  it("returns the backend message without redirecting when completion fails", async () => {
    mocks.fetch.mockImplementation(async (path: unknown) => {
      if (String(path).includes("complete-with-subscriptions")) {
        throw new Error("Payment not authorized")
      }
      return {
        cart: { id: "cart_1", shipping_address: { country_code: "ca" } },
      }
    })

    const result = await placeMixedSubscriptionOrder("cart_1")

    expect(result).toEqual({ ok: false, error: "Payment not authorized" })
    expect(mocks.redirect).not.toHaveBeenCalled()
    expect(mocks.advanceCartQueue).not.toHaveBeenCalled()
  })

  it("rejects a response that is not an order", async () => {
    mocks.fetch.mockImplementation(async (path: unknown) => {
      if (String(path).includes("complete-with-subscriptions")) {
        return { type: "cart" }
      }
      return {
        cart: { id: "cart_1", shipping_address: { country_code: "ca" } },
      }
    })

    const result = await placeMixedSubscriptionOrder("cart_1")

    expect(result.ok).toBe(false)
    expect(mocks.redirect).not.toHaveBeenCalled()
  })
})
