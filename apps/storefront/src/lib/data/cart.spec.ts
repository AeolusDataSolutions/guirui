import { beforeEach, expect, it, vi } from "vitest"

const clearReferralIfMatches = vi.fn()
const retrieve = vi.fn()
const update = vi.fn()
const setReferralCode = vi.fn()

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
  setReferralCode: (...a: unknown[]) => setReferralCode(...a),
}))
vi.mock("./referral", () => ({
  applyReferralCode: vi.fn(),
  clearReferralIfMatches: (...a: unknown[]) => clearReferralIfMatches(...a),
}))
vi.mock("./regions", () => ({ getRegion: vi.fn() }))
vi.mock("./locale-actions", () => ({ getLocale: vi.fn() }))
vi.mock("./subscriptions", () => ({ syncSubscriptionPricing: vi.fn() }))
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }))

import { applyPromoCode, removePromoCode } from "./cart"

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

const MISSING_EMAIL =
  'Attribute value for "customer_email" is required by promotion campaing budget'

it("applyPromoCode applies a code that lands on the cart", async () => {
  retrieve.mockResolvedValue({ cart: { promotions: [] } })
  update.mockResolvedValue({ cart: { promotions: [{ code: "WELCOME10" }] } })
  const res = await applyPromoCode("welcome10")
  expect(res).toEqual({ success: true })
  expect(setReferralCode).not.toHaveBeenCalled()
})

it("applyPromoCode stores an ambassador code as pending when the cart has no email", async () => {
  retrieve.mockResolvedValue({ cart: { promotions: [] } })
  update.mockRejectedValue(new Error(MISSING_EMAIL))
  const res = await applyPromoCode("meiqi15")
  expect(setReferralCode).toHaveBeenCalledWith("MEIQI15")
  expect(res).toEqual({
    success: true,
    pending: true,
    message: "MEIQI15 will be applied at checkout, once we have your email.",
  })
})

it("applyPromoCode explains a code Medusa left off the cart (email already used)", async () => {
  retrieve.mockResolvedValue({ cart: { promotions: [] } })
  update.mockResolvedValue({ cart: { promotions: [] } })
  const res = await applyPromoCode("MEIQI15")
  expect(res.success).toBe(false)
  expect(res.error).toMatch(/once per email address/)
  expect(setReferralCode).not.toHaveBeenCalled()
})

it("applyPromoCode still surfaces other Medusa errors untouched", async () => {
  retrieve.mockResolvedValue({ cart: { promotions: [] } })
  update.mockRejectedValue(new Error("The promotion code NOPE is invalid"))
  const res = await applyPromoCode("NOPE")
  expect(res).toEqual({ success: false, error: "The promotion code NOPE is invalid" })
  expect(setReferralCode).not.toHaveBeenCalled()
})
