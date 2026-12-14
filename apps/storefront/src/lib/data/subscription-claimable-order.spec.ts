import { beforeEach, describe, expect, it, vi } from "vitest"
vi.mock("server-only", () => ({}))

const fetchMock = vi.fn()
const getAuthHeaders = vi.fn()
const setClaimableOrder = vi.fn()

vi.mock("@lib/config", () => ({
  sdk: { client: { fetch: (...a: unknown[]) => fetchMock(...a) }, store: {} },
}))
vi.mock("./cookies", () => ({
  getAuthHeaders: () => getAuthHeaders(),
  getCacheOptions: async () => ({}),
  getCacheTag: async (t: string) => t,
  getCartId: async () => "cart_cookie",
  advanceCartQueue: vi.fn(),
  setClaimableOrder: (...a: unknown[]) => setClaimableOrder(...a),
}))
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }))
vi.mock("next/navigation", () => ({ redirect: vi.fn() }))

import { placeSubscriptionOrder } from "./subscriptions"

const subscribed = {
  type: "order",
  order: { id: "order_s1" },
  subscription: { id: "sub_1" },
}

beforeEach(() => {
  vi.clearAllMocks()
  getAuthHeaders.mockResolvedValue({})
  fetchMock.mockImplementation(async (path: string) =>
    path.endsWith("/subscribe")
      ? subscribed
      : { cart: { shipping_address: { country_code: "us" } } }
  )
})

describe("placeSubscriptionOrder claimable-order cookie", () => {
  it("remembers the order and cart for a guest", async () => {
    await placeSubscriptionOrder("cart_sub")
    expect(setClaimableOrder).toHaveBeenCalledWith({
      order_id: "order_s1",
      cart_id: "cart_sub",
    })
  })

  it("skips signed-in customers", async () => {
    getAuthHeaders.mockResolvedValue({ authorization: "Bearer tok" })
    await placeSubscriptionOrder("cart_sub")
    expect(setClaimableOrder).not.toHaveBeenCalled()
  })
})
