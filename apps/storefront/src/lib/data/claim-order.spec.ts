import { beforeEach, describe, expect, it, vi } from "vitest"

const fillPostPurchaseName = vi.fn()
const fetchMock = vi.fn()
const getClaimableOrder = vi.fn()
const clearClaimableOrder = vi.fn()
const revalidateTag = vi.fn()

vi.mock("./profile-name", () => ({
  fillPostPurchaseName: (...args: unknown[]) => fillPostPurchaseName(...args),
}))
vi.mock("@lib/config", () => ({
  sdk: { client: { fetch: (...a: unknown[]) => fetchMock(...a) } },
}))
vi.mock("./cookies", () => ({
  getClaimableOrder: () => getClaimableOrder(),
  clearClaimableOrder: () => clearClaimableOrder(),
  getCacheTag: async (t: string) => `${t}-x`,
}))
vi.mock("next/cache", () => ({ revalidateTag: (...a: unknown[]) => revalidateTag(...a) }))

import { claimPendingOrder } from "./claim-order"

const claimable = { order_id: "order_9", cart_id: "cart_9" }

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, "warn").mockImplementation(() => undefined)
  getClaimableOrder.mockResolvedValue(claimable)
  fetchMock.mockResolvedValue({ order_id: "order_9", claimed: true })
})

describe("claimPendingOrder", () => {
  it("does nothing without a cookie", async () => {
    getClaimableOrder.mockResolvedValue(null)
    await claimPendingOrder("tok")
    expect(fetchMock).not.toHaveBeenCalled()
    expect(clearClaimableOrder).not.toHaveBeenCalled()
  })

  it("posts the order and cart id with the new token, then clears the cookie and refreshes orders", async () => {
    await claimPendingOrder("tok")
    expect(fetchMock).toHaveBeenCalledWith("/store/customers/me/claim-order", {
      method: "POST",
      headers: { authorization: "Bearer tok" },
      body: claimable,
    })
    expect(clearClaimableOrder).toHaveBeenCalled()
    expect(revalidateTag).toHaveBeenCalledWith("orders-x")
    expect(fillPostPurchaseName).toHaveBeenCalledWith("tok", "order_9")
    expect(revalidateTag).toHaveBeenCalledWith("customers-x")
  })

  it("never throws and drops the cookie when the backend refuses the claim", async () => {
    fetchMock.mockRejectedValue({ status: 403, message: "different email" })
    await expect(claimPendingOrder("tok")).resolves.toBeUndefined()
    expect(fillPostPurchaseName).not.toHaveBeenCalled()
    expect(console.warn).toHaveBeenCalledWith("Claiming the guest order failed", { status: 403 })
    expect(clearClaimableOrder).toHaveBeenCalled()
  })

  it("keeps the cookie for a retry when the backend is unreachable", async () => {
    fetchMock.mockRejectedValue(new Error("fetch failed"))
    await expect(claimPendingOrder("tok")).resolves.toBeUndefined()
    expect(fillPostPurchaseName).not.toHaveBeenCalled()
    expect(clearClaimableOrder).not.toHaveBeenCalled()
  })
})
