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

import { resumeSubscription, selectPaymentMethod } from "./subscriptions"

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

describe("resumeSubscription", () => {
  const day = 86_400_000
  const detail = (next: string | null, effective: string | null = next) => ({
    subscription: { id: "sub_1", status: "active", frequency_interval: "week", frequency_value: 4, next_renewal_at: next, effective_next_renewal_at: effective },
  })
  const resume = () => {
    const data = new FormData()
    data.set("subscription_id", "sub_1")
    return resumeSubscription(idle, data)
  }

  it("names the next renewal when it is in the future", async () => {
    const next = new Date(Date.now() + 20 * day).toISOString()
    mocks.fetch.mockResolvedValue(detail(next))
    const state = await resume()
    expect(mocks.fetch).toHaveBeenCalledWith(
      "/store/customers/me/subscriptions/sub_1/resume",
      expect.objectContaining({ method: "POST" })
    )
    const date = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(next))
    expect(state).toMatchObject({ status: "success", message: `Your subscription is active again. Your next renewal is ${date}.` })
  })

  it("uses the effective renewal date when a delivery is skipped", async () => {
    const next = new Date(Date.now() + 20 * day).toISOString()
    const effective = new Date(Date.now() + 48 * day).toISOString()
    mocks.fetch.mockResolvedValue(detail(next, effective))
    const state = await resume()
    const date = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(effective))
    expect(state.message).toBe(`Your subscription is active again. Your next renewal is ${date}.`)
  })

  it.each([
    ["in the past", detail(new Date(Date.now() - 3 * day).toISOString())],
    ["missing", detail(null)],
    ["an unreadable response", { unexpected: true }],
  ])("keeps the plain message when the next renewal is %s", async (_name, response) => {
    mocks.fetch.mockResolvedValue(response)
    const state = await resume()
    expect(state).toMatchObject({ status: "success", message: "Your subscription is active again." })
  })

  it("reports a failed resume", async () => {
    mocks.fetch.mockRejectedValue(new Error("Subscription is not paused"))
    const state = await resume()
    expect(state).toMatchObject({ status: "error", error: "Subscription is not paused" })
  })
})
