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

import { startSubscriptionCardSetup } from "./subscriptions"

beforeEach(() => {
  vi.clearAllMocks()
})

describe("startSubscriptionCardSetup", () => {
  it("starts a SetupIntent on the subscription's own card route", async () => {
    mocks.fetch.mockResolvedValue({ provider_id: "pp_stripe_stripe-ca", client_secret: "seti_1_secret_x" })

    const result = await startSubscriptionCardSetup("sub_1")

    expect(mocks.fetch).toHaveBeenCalledWith(
      "/store/customers/me/subscriptions/sub_1/payment-method-setup",
      expect.objectContaining({ method: "POST", headers: { authorization: "Bearer token" } })
    )
    expect(result).toEqual({ ok: true, clientSecret: "seti_1_secret_x", providerId: "pp_stripe_stripe-ca" })
  })

  it("turns a failed request into a message instead of throwing", async () => {
    mocks.fetch.mockRejectedValue(new Error("This subscription does not pay by Stripe card."))

    const result = await startSubscriptionCardSetup("sub_1")

    expect(result).toEqual({ ok: false, message: "This subscription does not pay by Stripe card." })
  })

  it("refuses an id that is not a plain id, without calling the store", async () => {
    const result = await startSubscriptionCardSetup("../sub_1")

    expect(mocks.fetch).not.toHaveBeenCalled()
    expect(result).toEqual({ ok: false, message: "Subscription not found." })
  })
})
