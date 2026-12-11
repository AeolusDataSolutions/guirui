import { beforeEach, describe, expect, it, vi } from "vitest"

const fetchMock = vi.fn()

vi.mock("@lib/config", () => ({
  sdk: { client: { fetch: (...a: unknown[]) => fetchMock(...a) }, store: {} },
}))
vi.mock("./cookies", () => ({
  getAuthHeaders: async () => ({ authorization: "Bearer tok" }),
  getCacheOptions: async () => ({}),
}))

import { createTransferRequest, type TransferRequestState } from "./orders"

const initial: TransferRequestState = { success: false, error: null, email: null }

const form = (fields: Record<string, string>) => {
  const data = new FormData()
  for (const [key, value] of Object.entries(fields)) data.set(key, value)
  return data
}

beforeEach(() => {
  vi.clearAllMocks()
  fetchMock.mockResolvedValue({ order_number: 9, email: "me@example.com" })
})

describe("createTransferRequest", () => {
  it("posts the order number and email with the shopper's token", async () => {
    const result = await createTransferRequest(
      initial,
      form({ order_number: " #9 ", email: " me@example.com " })
    )

    expect(fetchMock).toHaveBeenCalledWith("/store/orders/transfer-request", {
      method: "POST",
      headers: { authorization: "Bearer tok" },
      body: { order_number: "#9", email: "me@example.com" },
    })
    expect(result).toEqual({ success: true, error: null, email: "me@example.com" })
  })

  it("asks for the missing field without calling the backend", async () => {
    const noNumber = await createTransferRequest(initial, form({ email: "me@example.com" }))
    const noEmail = await createTransferRequest(initial, form({ order_number: "9" }))

    expect(noNumber.error).toBe("Enter your order number.")
    expect(noEmail.error).toBe("Enter the email you used at checkout.")
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("shows the backend's friendly refusal as is", async () => {
    fetchMock.mockRejectedValue({
      status: 404,
      message: "We couldn't find an order with that number and email.",
    })

    const result = await createTransferRequest(
      initial,
      form({ order_number: "9", email: "me@example.com" })
    )

    expect(result).toEqual({
      success: false,
      error: "We couldn't find an order with that number and email.",
      email: null,
    })
  })

  it("never shows a raw network error", async () => {
    fetchMock.mockRejectedValue(new Error("fetch failed"))

    const result = await createTransferRequest(
      initial,
      form({ order_number: "9", email: "me@example.com" })
    )

    expect(result.success).toBe(false)
    expect(result.error).toBe(
      "We couldn't send the transfer request. Please try again in a moment."
    )
  })
})
