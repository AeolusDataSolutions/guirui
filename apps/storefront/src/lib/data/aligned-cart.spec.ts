import { beforeEach, describe, expect, it, vi } from "vitest"

const { retrieveCart, alignCartToCountry } = vi.hoisted(() => ({
  retrieveCart: vi.fn(),
  alignCartToCountry: vi.fn(),
}))

vi.mock("./cart", () => ({ retrieveCart, alignCartToCountry }))
vi.mock("@lib/util/medusa-error", () => ({ logCommerceFailure: vi.fn() }))

import { retrieveAlignedCart } from "./aligned-cart"

const usCart = { id: "cart_1", currency_code: "usd" }
const caCart = { id: "cart_1", currency_code: "cad" }

describe("retrieveAlignedCart", () => {
  beforeEach(() => vi.resetAllMocks())

  it("returns the moved cart, never the one read before the move", async () => {
    retrieveCart.mockResolvedValue(usCart)
    alignCartToCountry.mockResolvedValue({ cart: caCart, switchedFrom: "usd" })

    await expect(retrieveAlignedCart("ca")).resolves.toEqual({
      cart: caCart,
      switchedFrom: "usd",
    })
    expect(alignCartToCountry).toHaveBeenCalledWith(usCart, "ca")
  })

  it("does nothing without a cart", async () => {
    retrieveCart.mockResolvedValue(null)

    await expect(retrieveAlignedCart("ca")).resolves.toEqual({
      cart: null,
      switchedFrom: null,
    })
    expect(alignCartToCountry).not.toHaveBeenCalled()
  })

  it("keeps the page up with the old cart when the move fails", async () => {
    retrieveCart.mockResolvedValue(usCart)
    alignCartToCountry.mockRejectedValue(new Error("backend down"))

    await expect(retrieveAlignedCart("ca")).resolves.toEqual({
      cart: usCart,
      switchedFrom: null,
    })
  })
})
