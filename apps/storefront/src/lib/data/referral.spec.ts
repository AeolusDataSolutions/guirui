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

import { applyReferralCode, clearReferralIfMatches, getPendingReferralCode } from "./referral"

beforeEach(() => {
  vi.clearAllMocks()
  retrieve.mockResolvedValue({ cart: { email: "a@example.com", promotions: [] } })
  update.mockResolvedValue({ cart: { promotions: [{ code: "MEIQI15" }] } })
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
    retrieve.mockResolvedValue({ cart: { email: "a@example.com", promotions: [{ code: "WELCOME10", is_automatic: false }] } })
    await applyReferralCode("cart_1")
    expect(update).not.toHaveBeenCalled()
  })

  it("applies the code when only automatic promotions are present", async () => {
    getReferralCode.mockResolvedValue("MEIQI15")
    retrieve.mockResolvedValue({ cart: { email: "a@example.com", promotions: [{ code: "TRIO", is_automatic: true }] } })
    await applyReferralCode("cart_1")
    expect(update).toHaveBeenCalledWith("cart_1", { promo_codes: ["MEIQI15"] }, { fields: "*promotions" }, {})
    expect(clearReferralCode).not.toHaveBeenCalled()
  })

  it("clears the cookie and does not throw when the update fails", async () => {
    getReferralCode.mockResolvedValue("NOPE123")
    update.mockRejectedValue(new Error("promotion not found"))
    await expect(applyReferralCode("cart_1")).resolves.toBeUndefined()
    expect(clearReferralCode).toHaveBeenCalled()
  })

  it("does nothing and keeps the cookie while the cart has no email", async () => {
    getReferralCode.mockResolvedValue("MEIQI15")
    retrieve.mockResolvedValue({ cart: { email: null, promotions: [] } })
    await applyReferralCode("cart_1")
    expect(update).not.toHaveBeenCalled()
    expect(clearReferralCode).not.toHaveBeenCalled()
  })

  it("keeps the cookie when Medusa still reports the email as missing", async () => {
    getReferralCode.mockResolvedValue("MEIQI15")
    update.mockRejectedValue(
      new Error('Attribute value for "customer_email" is required by promotion campaing budget')
    )
    await applyReferralCode("cart_1")
    expect(clearReferralCode).not.toHaveBeenCalled()
  })

  it("clears the cookie when the email already used an ambassador code (200, code left off)", async () => {
    getReferralCode.mockResolvedValue("MEIQI15")
    update.mockResolvedValue({ cart: { promotions: [] } })
    await applyReferralCode("cart_1")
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

describe("getPendingReferralCode", () => {
  it("returns the cookie code when it is not on the cart", async () => {
    getReferralCode.mockResolvedValue("MEIQI15")
    expect(await getPendingReferralCode({ promotions: [] })).toBe("MEIQI15")
  })

  it("returns null once the code is on the cart", async () => {
    getReferralCode.mockResolvedValue("MEIQI15")
    expect(await getPendingReferralCode({ promotions: [{ code: "meiqi15" }] })).toBeNull()
  })

  it("returns null without a cookie", async () => {
    getReferralCode.mockResolvedValue(undefined)
    expect(await getPendingReferralCode({ promotions: [] })).toBeNull()
  })
})
