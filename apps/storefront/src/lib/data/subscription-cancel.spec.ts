import { beforeEach, describe, expect, it, vi } from "vitest"

const { fetch } = vi.hoisted(() => ({ fetch: vi.fn() }))
vi.mock("server-only", () => ({}))
vi.mock("@lib/config", () => ({ sdk: { client: { fetch } } }))
vi.mock("./cookies", () => ({ getAuthHeaders: async () => ({ authorization: "Bearer test" }) }))
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }))
vi.mock("next/navigation", () => ({ redirect: vi.fn() }))
import { cancelSubscription } from "./subscriptions"
import type { SubscriptionActionState } from "@lib/util/subscription-types"

const idle: SubscriptionActionState = { status: "idle", error: null, message: null }
const form = () => { const data = new FormData(); data.set("subscription_id", "sub_1"); return data }

describe("immediate cancellation", () => {
  beforeEach(() => vi.resetAllMocks())
  it("confirms the returned effective date", async () => {
    fetch.mockResolvedValue({ subscription: { id: "sub_1", status: "cancelled", cancel_effective_at: "2026-12-04T00:00:00.000Z" } })
    const result = await cancelSubscription(idle, form())
    expect(fetch).toHaveBeenCalledWith("/store/customers/me/subscriptions/sub_1/cancel", expect.objectContaining({ method: "POST", headers: { authorization: "Bearer test" } }))
    expect(result.status).toBe("success")
    expect(result.message).toContain("Dec 4, 2026")
  })
  it("confirms a legacy cancellation without inventing a date", async () => {
    fetch.mockResolvedValue({ subscription: { id: "sub_1", status: "cancelled", cancel_effective_at: null } })
    expect(await cancelSubscription(idle, form())).toMatchObject({ status: "success", message: "Your subscription is cancelled." })
  })
  it("does not report success on errors or unexpected responses", async () => {
    fetch.mockRejectedValueOnce(new Error("Try again"))
    expect((await cancelSubscription(idle, form())).status).toBe("error")
    for (const response of [{}, { subscription: { id: "sub_1", status: "active" } }, { subscription: { id: "other", status: "cancelled" } }]) {
      fetch.mockResolvedValueOnce(response)
      expect((await cancelSubscription(idle, form())).status).toBe("error")
    }
  })
})
