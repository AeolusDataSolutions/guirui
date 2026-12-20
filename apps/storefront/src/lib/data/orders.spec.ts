import { beforeEach, describe, expect, it, vi } from "vitest"

const fetchMock = vi.fn()

vi.mock("@lib/config", () => ({
  sdk: { client: { fetch: (...a: unknown[]) => fetchMock(...a) }, store: {} },
}))
vi.mock("./cookies", () => ({
  getAuthHeaders: async () => ({ authorization: "Bearer tok" }),
  getCacheOptions: async () => ({}),
}))

import { createTransferRequest, listOrders, type TransferRequestState } from "./orders"

const initial: TransferRequestState = { success: false, error: null, email: null }

const form = (fields: Record<string, string>) => {
  const data = new FormData()
  for (const [key, value] of Object.entries(fields)) data.set(key, value)
  return data
}

beforeEach(() => {
  vi.clearAllMocks()
  fetchMock.mockResolvedValue({ order_code: "GR-7K3M9Q", email: "me@example.com" })
})

describe("createTransferRequest", () => {
  it("posts only the order code with the shopper's token and reports the account email", async () => {
    const result = await createTransferRequest(initial, form({ order_code: " #GR-7K3M9Q " }))

    expect(fetchMock).toHaveBeenCalledWith("/store/orders/transfer-request", {
      method: "POST",
      headers: { authorization: "Bearer tok" },
      body: { order_code: "#GR-7K3M9Q" },
    })
    expect(result).toEqual({ success: true, error: null, email: "me@example.com" })
  })

  it("asks for the order number without calling the backend", async () => {
    const result = await createTransferRequest(initial, form({}))

    expect(result.error).toBe("Enter your order number.")
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("shows the backend's friendly refusal as is", async () => {
    const message = "We couldn't find an order with that number under your account email."
    fetchMock.mockRejectedValue({ status: 404, message })

    const result = await createTransferRequest(initial, form({ order_code: "GR-7K3M9Q" }))

    expect(result).toEqual({ success: false, error: message, email: null })
  })

  it("never shows a raw network error", async () => {
    fetchMock.mockRejectedValue(new Error("fetch failed"))

    const result = await createTransferRequest(initial, form({ order_code: "GR-7K3M9Q" }))

    expect(result.success).toBe(false)
    expect(result.error).toBe(
      "We couldn't send the transfer request. Please try again in a moment."
    )
  })
})

it("reads the signed-in customer's order history without shared caching", async () => {
  fetchMock.mockResolvedValue({ orders: [] })
  await listOrders()
  expect(fetchMock).toHaveBeenCalledWith(
    "/store/orders",
    expect.objectContaining({ cache: "no-store" })
  )
})
