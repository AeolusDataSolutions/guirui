import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({ fetch: vi.fn() }))

vi.mock("server-only", () => ({}))
vi.mock("@lib/config", () => ({ sdk: { client: { fetch: mocks.fetch } } }))
vi.mock("./cookies", () => ({
  getAuthHeaders: async () => ({ authorization: "Bearer token" }),
  getCacheOptions: async () => ({}),
  getCacheTag: async (tag: string) => tag,
  getCartId: async () => "cart_1",
  setClaimableOrder: vi.fn(),
  advanceCartQueue: vi.fn(),
}))
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }))
vi.mock("next/navigation", () => ({ redirect: vi.fn() }))
vi.mock("./subscription-enrollment", () => ({ isSubscriptionEnrollmentEnabled: () => false }))

import { selectPaymentMethod } from "./subscriptions"

const form = (paymentMethodId = "pm_new") => {
  const data = new FormData()
  data.set("subscription_id", "sub_1")
  data.set("payment_method_id", paymentMethodId)
  return data
}

const idle = { status: "idle" as const, message: null, error: null }

beforeEach(() => {
  vi.clearAllMocks()
})

describe("selectPaymentMethod", () => {
  it("updates every subscription on the card through the fan-out route", async () => {
    mocks.fetch.mockResolvedValue({
      updated_ids: ["sub_1"],
      failed_ids: [],
      subscription: { id: "sub_1" },
    })

    const state = await selectPaymentMethod(idle, form())

    expect(mocks.fetch).toHaveBeenCalledWith(
      "/store/customers/me/subscriptions/sub_1/payment-method-all",
      expect.objectContaining({
        method: "POST",
        body: { payment_method_id: "pm_new" },
      })
    )
    expect(state).toMatchObject({
      status: "success",
      message: "Your renewals will use this card.",
    })
  })

  it("counts all updated subscriptions", async () => {
    mocks.fetch.mockResolvedValue({
      updated_ids: ["sub_1", "sub_2", "sub_3"],
      failed_ids: [],
    })

    const state = await selectPaymentMethod(idle, form())

    expect(state.message).toBe("Card updated for 3 subscriptions.")
  })

  it("reports a partial update", async () => {
    mocks.fetch.mockResolvedValue({
      updated_ids: ["sub_1", "sub_2"],
      failed_ids: ["sub_3"],
    })

    const state = await selectPaymentMethod(idle, form())

    expect(state.message).toBe(
      "Card updated for 2 of 3 subscriptions. Open the others to update them."
    )
  })
})
