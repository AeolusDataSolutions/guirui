import { beforeEach, expect, it, vi } from "vitest"

const transfer = vi.fn()
const update = vi.fn()

vi.mock("@lib/config", () => ({
  sdk: {
    store: {
      cart: {
        transferCart: (...a: unknown[]) => transfer(...a),
        update: (...a: unknown[]) => update(...a),
      },
    },
  },
}))
vi.mock("./cookies", () => ({
  getAuthHeaders: async () => ({ authorization: "Bearer t" }),
  getCacheOptions: async () => ({}),
  getCacheTag: async (t: string) => t,
  getCartId: async () => "cart_1",
  getPendingCustomer: vi.fn(),
  removeAuthToken: vi.fn(),
  removeCartId: vi.fn(),
  removePendingCustomer: vi.fn(),
  setAuthToken: vi.fn(),
  setPendingCustomer: vi.fn(),
}))
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }))
vi.mock("next/navigation", () => ({ redirect: vi.fn() }))

import { transferCart } from "./customer"

beforeEach(() => {
  vi.clearAllMocks()
  update.mockResolvedValue({ cart: { id: "cart_1" } })
})

it("transferCart lowercases a mixed-case customer email Medusa put on the cart", async () => {
  transfer.mockResolvedValue({ cart: { id: "cart_1", email: "Friend@Example.com" } })
  await transferCart()
  expect(update).toHaveBeenCalledWith(
    "cart_1",
    { email: "friend@example.com" },
    {},
    { authorization: "Bearer t" }
  )
})

it("transferCart leaves an already lowercase email alone", async () => {
  transfer.mockResolvedValue({ cart: { id: "cart_1", email: "friend@example.com" } })
  await transferCart()
  expect(update).not.toHaveBeenCalled()
})

it("transferCart does not fail when the cart has no email", async () => {
  transfer.mockResolvedValue({ cart: { id: "cart_1", email: null } })
  await transferCart()
  expect(update).not.toHaveBeenCalled()
})
