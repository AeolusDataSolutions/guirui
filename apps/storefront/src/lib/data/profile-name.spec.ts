import type { HttpTypes } from "@medusajs/types"
import { beforeEach, expect, it, vi } from "vitest"
import { fillPostPurchaseName, profileName } from "./profile-name"

const { retrieve, update, list } = vi.hoisted(() => ({
  retrieve: vi.fn(),
  update: vi.fn(),
  list: vi.fn(),
}))

vi.mock("server-only", () => ({}))
vi.mock("@lib/config", () => ({
  sdk: { store: { customer: { retrieve, update }, order: { list } } },
}))
vi.mock("./cookies", () => ({
  getAuthHeaders: async () => ({ authorization: "Bearer profile" }),
}))

const customer = {
  email: "shopper@example.com",
  first_name: null,
  last_name: null,
  addresses: [],
} as unknown as HttpTypes.StoreCustomer
const order = {
  id: "order_1",
  email: "Shopper@example.com ",
  shipping_address: { first_name: " Lee ", last_name: "Wu" },
}
const expectedName = { first_name: "Lee", last_name: "Wu" }

beforeEach(() => {
  vi.resetAllMocks()
  retrieve.mockResolvedValue({ customer })
  list.mockResolvedValue({ orders: [order] })
})

it("saves only the owned order’s shipping name after sign-in", async () => {
  const headers = { authorization: "Bearer verified" }
  await fillPostPurchaseName("verified", "order_1")
  expect(retrieve).toHaveBeenCalledWith({}, headers)
  expect(list).toHaveBeenCalledWith(expect.objectContaining({ id: "order_1" }), headers)
  expect(update).toHaveBeenCalledWith(expectedName, {}, headers)
})

it("never mixes a saved name with a shipping recipient", async () => {
  const shopper = { ...customer, first_name: "Quinn" }
  retrieve.mockResolvedValue({ customer: shopper })
  await fillPostPurchaseName("verified", "order_1")
  expect(await profileName(shopper)).toMatchObject({ first_name: "Quinn", last_name: null })
  expect(list).not.toHaveBeenCalled()
  expect(update).not.toHaveBeenCalled()
})

it.each([
  [],
  [{ ...order, email: "someone@example.com" }],
  [{ ...order, id: "other" }],
  [{ ...order, shipping_address: null }],
])("skips missing or mismatched order data %#", async (...orders) => {
  list.mockResolvedValue({ orders })
  await fillPostPurchaseName("verified", "order_1")
  expect(update).not.toHaveBeenCalled()
})

it("keeps sign-in working when the name update fails", async () => {
  update.mockRejectedValue(new Error("unavailable"))
  await expect(fillPostPurchaseName("verified", "order_1")).resolves.toBeUndefined()
})

it("prefills existing profiles from default shipping, then the first owned order, without writing", async () => {
  const address = { first_name: "Jin", last_name: "Sun", is_default_shipping: true }
  expect(await profileName({
    ...customer,
    addresses: [address as HttpTypes.StoreCustomerAddress],
  })).toMatchObject(address)
  expect(list).not.toHaveBeenCalled()
  expect(await profileName(customer)).toEqual(expectedName)
  expect(list).toHaveBeenCalledWith(
    expect.objectContaining({ order: "created_at", limit: 1 }),
    { authorization: "Bearer profile" }
  )
  expect(update).not.toHaveBeenCalled()
})
