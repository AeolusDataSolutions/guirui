import { beforeEach, expect, it, vi } from "vitest"

const clearReferralIfMatches = vi.fn()
const retrieve = vi.fn()
const update = vi.fn()

vi.mock("@lib/config", () => ({
  sdk: {
    client: { fetch: (...a: unknown[]) => retrieve(...a) },
    store: { cart: { update: (...a: unknown[]) => update(...a) } },
  },
}))
vi.mock("./cookies", () => ({
  getAuthHeaders: async () => ({}),
  getCacheOptions: async () => ({}),
  getCacheTag: async (t: string) => t,
  getCartId: async () => "cart_1",
  removeCartId: vi.fn(),
  setCartId: vi.fn(),
  setCountryChoice: vi.fn(),
}))
vi.mock("./referral", () => ({
  applyReferralCode: vi.fn(),
  clearReferralIfMatches: (...a: unknown[]) => clearReferralIfMatches(...a),
}))
vi.mock("./regions", () => ({ getRegion: vi.fn() }))
vi.mock("./locale-actions", () => ({ getLocale: vi.fn() }))
vi.mock("./subscriptions", () => ({ syncSubscriptionPricing: vi.fn() }))
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }))

import { removePromoCode } from "./cart"

beforeEach(() => {
  vi.clearAllMocks()
  retrieve.mockResolvedValue({
    cart: { promotions: [{ code: "MEIQI15", is_automatic: false }] },
  })
  update.mockResolvedValue({ cart: { id: "cart_1" } })
})

it("removePromoCode hands the removed code to the referral cleanup", async () => {
  const res = await removePromoCode("MEIQI15")
  expect(res.success).toBe(true)
  expect(update).toHaveBeenCalledWith("cart_1", { promo_codes: [] }, {}, {})
  expect(clearReferralIfMatches).toHaveBeenCalledWith("MEIQI15")
})

it("removePromoCode leaves the referral alone when the update fails", async () => {
  update.mockRejectedValue(new Error("boom"))
  const res = await removePromoCode("MEIQI15")
  expect(res.success).toBe(false)
  expect(clearReferralIfMatches).not.toHaveBeenCalled()
})
