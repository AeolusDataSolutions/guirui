import { beforeEach, expect, it, vi } from "vitest"

const getAuthHeaders = vi.fn()
const fetchCustomer = vi.fn()
const transfer = vi.fn()
const update = vi.fn()
const authRegister = vi.fn()
const authLogin = vi.fn()
const customerRetrieve = vi.fn()
const customerCreate = vi.fn()
const customerCreateAddress = vi.fn()
const setPendingCustomer = vi.fn()
const getPendingCustomer = vi.fn()
const removePendingCustomer = vi.fn()
const claimPendingOrder = vi.fn()

vi.mock("@lib/config", () => ({
  sdk: {
    client: { fetch: (...a: unknown[]) => fetchCustomer(...a) },
    auth: {
      register: (...a: unknown[]) => authRegister(...a),
      login: (...a: unknown[]) => authLogin(...a),
    },
    store: {
      cart: {
        transferCart: (...a: unknown[]) => transfer(...a),
        update: (...a: unknown[]) => update(...a),
      },
      customer: {
        retrieve: (...a: unknown[]) => customerRetrieve(...a),
        create: (...a: unknown[]) => customerCreate(...a),
        createAddress: (...a: unknown[]) => customerCreateAddress(...a),
      },
    },
  },
}))
vi.mock("./cookies", () => ({
  getAuthHeaders: () => getAuthHeaders(),
  getCacheOptions: async () => ({}),
  getCacheTag: async (t: string) => t,
  getCartId: async () => "cart_1",
  getPendingCustomer: (...a: unknown[]) => getPendingCustomer(...a),
  removeAuthToken: vi.fn(),
  removeCartId: vi.fn(),
  removePendingCustomer: (...a: unknown[]) => removePendingCustomer(...a),
  setAuthToken: vi.fn(),
  setPendingCustomer: (...a: unknown[]) => setPendingCustomer(...a),
}))
vi.mock("./claim-order", () => ({
  claimPendingOrder: (...a: unknown[]) => claimPendingOrder(...a),
}))
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }))
vi.mock("next/navigation", () => ({ redirect: vi.fn() }))

import { login, retrieveCustomer, signup, transferCart } from "./customer"

beforeEach(() => {
  vi.clearAllMocks()
  getAuthHeaders.mockResolvedValue({ authorization: "Bearer t" })
  claimPendingOrder.mockResolvedValue(undefined)
  update.mockResolvedValue({ cart: { id: "cart_1" } })
  transfer.mockResolvedValue({ cart: { id: "cart_1", email: null } })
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

it("transferCart still succeeds when the email normalization update fails", async () => {
  transfer.mockResolvedValue({ cart: { id: "cart_1", email: "Friend@Example.com" } })
  update.mockRejectedValue(new Error("update failed"))
  await expect(transferCart()).resolves.toBeUndefined()
})

it("signup saves optional shipping address on new customer creation", async () => {
  let storedPending: unknown = null
  setPendingCustomer.mockImplementation(async (payload) => {
    storedPending = payload
  })
  getPendingCustomer.mockImplementation(async () => storedPending)
  authRegister.mockResolvedValue("reg_token")
  authLogin.mockResolvedValue("login_token")
  customerRetrieve.mockRejectedValue(new Error("not created"))
  customerCreate.mockResolvedValue({ customer: { id: "cus_1" } })
  customerCreateAddress.mockResolvedValue({ customer: { id: "cus_1" } })

  const formData = new FormData()
  formData.set("first_name", "Aya")
  formData.set("last_name", "Liang")
  formData.set("email", "aya@example.com")
  formData.set("phone", "7789900686")
  formData.set("password", "secret123")
  formData.set("address_1", "1209 Mountain Road Place Northeast")
  formData.set("address_city", "Albuquerque")
  formData.set("address_province", "NM")
  formData.set("address_postal_code", "87110")
  formData.set("address_country_code", "US")

  const result = await signup(null, formData)

  expect(result).toEqual({ state: "success" })
  expect(setPendingCustomer).toHaveBeenCalledWith(
    expect.objectContaining({
      email: "aya@example.com",
      first_name: "Aya",
      last_name: "Liang",
      phone: "7789900686",
      address: expect.objectContaining({
        address_1: "1209 Mountain Road Place Northeast",
        city: "Albuquerque",
        province: "NM",
        postal_code: "87110",
        country_code: "us",
      }),
    })
  )
  expect(customerCreateAddress).toHaveBeenCalledWith(
    expect.objectContaining({
      first_name: "Aya",
      last_name: "Liang",
      address_1: "1209 Mountain Road Place Northeast",
      city: "Albuquerque",
      country_code: "us",
      is_default_shipping: true,
      is_default_billing: true,
    }),
    {},
    { authorization: "Bearer login_token" }
  )
  expect(removePendingCustomer).toHaveBeenCalled()
})

it("signup still succeeds if saving the optional address fails", async () => {
  let storedPending: unknown = null
  setPendingCustomer.mockImplementation(async (payload) => {
    storedPending = payload
  })
  getPendingCustomer.mockImplementation(async () => storedPending)
  authRegister.mockResolvedValue("reg_token")
  authLogin.mockResolvedValue("login_token")
  customerRetrieve.mockRejectedValue(new Error("not created"))
  customerCreate.mockResolvedValue({ customer: { id: "cus_1" } })
  customerCreateAddress.mockRejectedValue(new Error("address error"))

  const formData = new FormData()
  formData.set("first_name", "Aya")
  formData.set("last_name", "Liang")
  formData.set("email", "aya@example.com")
  formData.set("password", "secret123")
  formData.set("address_1", "1209 Mountain Road Place Northeast")
  formData.set("address_city", "Albuquerque")
  formData.set("address_country_code", "us")

  const result = await signup(null, formData)

  expect(result).toEqual({ state: "success" })
  expect(removePendingCustomer).toHaveBeenCalled()
})

const signupForm = () => {
  const formData = new FormData()
  formData.set("first_name", "Aya")
  formData.set("last_name", "Liang")
  formData.set("email", "aya@example.com")
  formData.set("password", "secret123")
  return formData
}

it("signup claims the order just placed as a guest, using the new customer token", async () => {
  authRegister.mockResolvedValue("reg_token")
  authLogin.mockResolvedValue("login_token")
  customerRetrieve.mockRejectedValue(new Error("not created"))
  customerCreate.mockResolvedValue({ customer: { id: "cus_1" } })

  const result = await signup(null, signupForm())

  expect(result).toEqual({ state: "success" })
  expect(claimPendingOrder).toHaveBeenCalledWith("login_token")
  expect(customerCreate.mock.invocationCallOrder[0]).toBeLessThan(
    claimPendingOrder.mock.invocationCallOrder[0]
  )
})

it("signup still succeeds when claiming the order throws", async () => {
  authRegister.mockResolvedValue("reg_token")
  authLogin.mockResolvedValue("login_token")
  customerRetrieve.mockRejectedValue(new Error("not created"))
  customerCreate.mockResolvedValue({ customer: { id: "cus_1" } })
  claimPendingOrder.mockRejectedValue(new Error("boom"))

  const result = await signup(null, signupForm())

  expect(result).toEqual({ state: "success" })
})

it("a plain login from the confirmation page claims the order too", async () => {
  authLogin.mockResolvedValue("existing_token")
  customerRetrieve.mockResolvedValue({ customer: { id: "cus_1" } })

  const formData = new FormData()
  formData.set("email", "aya@example.com")
  formData.set("password", "secret123")
  const result = await login(null, formData)

  expect(result).toEqual({ state: "success" })
  expect(claimPendingOrder).toHaveBeenCalledWith("existing_token")
})

it("skips the customer endpoint for anonymous visits", async () => {
  getAuthHeaders.mockResolvedValue({})
  expect(await retrieveCustomer()).toBeNull()
  expect(fetchCustomer).not.toHaveBeenCalled()
})

it("keeps signed-in profile reads private and omits order history", async () => {
  fetchCustomer.mockResolvedValue({ customer: { id: "cus_1" } })
  expect(await retrieveCustomer()).toEqual({ id: "cus_1" })
  expect(fetchCustomer).toHaveBeenCalledWith("/store/customers/me", {
    method: "GET",
    headers: { authorization: "Bearer t" },
    cache: "no-store",
  })
})
