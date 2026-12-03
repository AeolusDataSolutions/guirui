import { beforeEach, describe, expect, it, vi } from "vitest"

const retrieve = vi.fn()
const update = vi.fn()
const getReferralCode = vi.fn()
const clearReferralCode = vi.fn()

vi.mock("@lib/config", () => ({
  sdk: { store: { cart: { retrieve: (...a: unknown[]) => retrieve(...a), update: (...a: unknown[]) => update(...a) } } },
}))
vi.mock("./cookies", () => ({
  getAuthHeaders: async () => ({}),
  getCacheTag: async (t: string) => `${t}-x`,
  getReferralCode: () => getReferralCode(),
  clearReferralCode: () => clearReferralCode(),
}))
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }))

import { applyReferralCode, clearReferralIfMatches } from "./referral"

beforeEach(() => {
  vi.clearAllMocks()
  retrieve.mockResolvedValue({ cart: { promotions: [] } })
  update.mockResolvedValue({})
})

describe("applyReferralCode", () => {
  it("does nothing without a cookie", async () => {
    getReferralCode.mockResolvedValue(undefined)
    await applyReferralCode("cart_1")
    expect(retrieve).not.toHaveBeenCalled()
    expect(update).not.toHaveBeenCalled()
  })

  it("skips a cart that already has a manual code", async () => {
    getReferralCode.mockResolvedValue("MEIQI15")
    retrieve.mockResolvedValue({ cart: { promotions: [{ code: "WELCOME10", is_automatic: false }] } })
    await applyReferralCode("cart_1")
    expect(update).not.toHaveBeenCalled()
  })

  it("applies the code when only automatic promotions are present", async () => {
    getReferralCode.mockResolvedValue("MEIQI15")
    retrieve.mockResolvedValue({ cart: { promotions: [{ code: "TRIO", is_automatic: true }] } })
    await applyReferralCode("cart_1")
    expect(update).toHaveBeenCalledWith("cart_1", { promo_codes: ["MEIQI15"] }, {}, {})
    expect(clearReferralCode).not.toHaveBeenCalled()
  })

  it("clears the cookie and does not throw when the update fails", async () => {
    getReferralCode.mockResolvedValue("NOPE123")
    update.mockRejectedValue(new Error("promotion not found"))
    await expect(applyReferralCode("cart_1")).resolves.toBeUndefined()
    expect(clearReferralCode).toHaveBeenCalled()
  })

  it("never throws when the cart can't be read", async () => {
    getReferralCode.mockResolvedValue("MEIQI15")
    retrieve.mockRejectedValue(new Error("down"))
    await expect(applyReferralCode("cart_1")).resolves.toBeUndefined()
  })
})

describe("clearReferralIfMatches", () => {
  it("clears when the removed code is the referral code", async () => {
    getReferralCode.mockResolvedValue("MEIQI15")
    await clearReferralIfMatches("meiqi15")
    expect(clearReferralCode).toHaveBeenCalled()
  })

  it("keeps the cookie for a different code", async () => {
    getReferralCode.mockResolvedValue("MEIQI15")
    await clearReferralIfMatches("WELCOME10")
    expect(clearReferralCode).not.toHaveBeenCalled()
  })
})
