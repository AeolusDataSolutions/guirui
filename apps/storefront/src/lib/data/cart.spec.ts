import { beforeEach, describe, expect, it, vi } from "vitest"

const clearReferralIfMatches = vi.fn()
const retrieve = vi.fn()
const update = vi.fn()
const advanceCartQueue = vi.fn()
const complete = vi.fn()
const setReferralCode = vi.fn()
const setClaimableOrder = vi.fn()
const getAuthHeaders = vi.fn()
const createCart = vi.fn()
const createLineItem = vi.fn()
const deleteLineItemSdk = vi.fn()
const addShippingMethod = vi.fn()

vi.mock("@lib/config", () => ({
  sdk: {
    client: { fetch: (...a: unknown[]) => retrieve(...a) },
    store: {
      cart: {
        update: (...a: unknown[]) => update(...a),
        complete: (...a: unknown[]) => complete(...a),
        create: (...a: unknown[]) => createCart(...a),
        createLineItem: (...a: unknown[]) => createLineItem(...a),
        deleteLineItem: (...a: unknown[]) => deleteLineItemSdk(...a),
        addShippingMethod: (...a: unknown[]) => addShippingMethod(...a),
      },
    },
  },
}))
vi.mock("./cookies", () => ({
  getAuthHeaders: () => getAuthHeaders(),
  setClaimableOrder: (...a: unknown[]) => setClaimableOrder(...a),
  getCacheOptions: async () => ({}),
  getCacheTag: async (t: string) => t,
  getCartId: async () => "cart_1",
  removeCartId: vi.fn(),
  setCartId: vi.fn(),
  advanceCartQueue: (...a: unknown[]) => advanceCartQueue(...a),
  setPendingCartIds: vi.fn(),
  clearPendingCartIds: vi.fn(),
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
vi.mock("next/navigation", () => ({ redirect: vi.fn() }))

import {
  applyPromoCode,
  placeOrder,
  removePromoCode,
  retrieveCart,
  setAddresses,
  updateRegion,
} from "./cart"
import { removeCartId, setCartId, setPendingCartIds } from "./cookies"
import { redirect } from "next/navigation"
import { getRegion } from "./regions"
import { syncSubscriptionPricing } from "./subscriptions"

beforeEach(() => {
  vi.clearAllMocks()
  getAuthHeaders.mockResolvedValue({})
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

it("applyPromoCode explains when the code replaced the automatic bundle discount", async () => {
  retrieve.mockResolvedValue({
    cart: { promotions: [{ id: "promo_trio", code: "TRIO", is_automatic: true }] },
  })
  update.mockResolvedValue({
    cart: { promotions: [{ id: "promo_amb", code: "MEIQI15", is_automatic: false }] },
  })
  const res = await applyPromoCode("meiqi15")
  expect(update).toHaveBeenCalledWith(
    "cart_1",
    { promo_codes: ["MEIQI15"] },
    { fields: "*promotions" },
    {}
  )
  expect(res).toEqual({
    success: true,
    message:
      "Your code replaces the bundle discount, since the two can't be combined. Remove the code to get the bundle discount back.",
  })
})

it("applyPromoCode says nothing extra when the bundle discount stays", async () => {
  retrieve.mockResolvedValue({
    cart: { promotions: [{ id: "promo_trio", code: "TRIO", is_automatic: true }] },
  })
  update.mockResolvedValue({
    cart: {
      promotions: [
        { id: "promo_trio", code: "TRIO", is_automatic: true },
        { id: "promo_w", code: "WELCOME10", is_automatic: false },
      ],
    },
  })
  const res = await applyPromoCode("welcome10")
  expect(res).toEqual({ success: true })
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

const completeRefusal = (message: string) => ({
  response: { data: { message }, status: 400, headers: {} },
  config: { url: "/store/carts/cart_1/complete", baseURL: "http://localhost" },
})

it("placeOrder shows the used-code message as is and forgets that code", async () => {
  complete.mockRejectedValue(
    completeRefusal(
      "The code MEIQI15 has already been used with this email address. Remove it to place your order"
    )
  )
  await expect(placeOrder("cart_1")).rejects.toThrow(
    "The code MEIQI15 has already been used with this email address. Remove it to place your order."
  )
  expect(clearReferralIfMatches).toHaveBeenCalledWith("MEIQI15")
})

it("placeOrder leaves the referral alone for other completion errors", async () => {
  complete.mockRejectedValue(completeRefusal("Cart is pending approval"))
  await expect(placeOrder("cart_1")).rejects.toThrow("Cart is pending approval.")
  expect(clearReferralIfMatches).not.toHaveBeenCalled()
})

it("setAddresses saves the checkout email lowercased and trimmed", async () => {
  const form = new FormData()
  form.set("email", "  Friend@Example.COM ")
  form.set("shipping_address.country_code", "us")
  form.set("same_as_billing", "on")
  await setAddresses(null, form)
  expect(update).toHaveBeenCalledWith(
    "cart_1",
    expect.objectContaining({ email: "friend@example.com" }),
    {},
    {}
  )
})

const addressForm = () => {
  const form = new FormData()
  form.set("email", "buyer@example.com")
  form.set("shipping_address.country_code", "us")
  form.set("same_as_billing", "on")
  return form
}

it("setAddresses splits a mixed cart into per-subscription carts and queues the rest", async () => {
  const subLine = (id: string, variant_id: string) => ({
    id,
    variant_id,
    quantity: 1,
    metadata: {
      is_subscription: true,
      frequency_interval: "week",
      frequency_value: 4,
    },
  })
  const address = {
    id: "addr_1",
    created_at: "2026-12-10T00:00:00Z",
    updated_at: "2026-12-10T00:00:00Z",
    cart_id: "cart_1",
    first_name: "Aya",
    last_name: "Liang",
    address_1: "1 Main St",
    address_2: "",
    company: null,
    city: "Toronto",
    country_code: "ca",
    province: "ON",
    postal_code: "M5V 1J1",
    phone: null,
  }
  const mixedCart = {
    id: "cart_1",
    region_id: "reg_1",
    email: "buyer@example.com",
    currency_code: "usd",
    completed_at: null,
    customer_id: "cus_1",
    sales_channel: { metadata: null },
    items: [
      subLine("li_sub1", "var_1"),
      { id: "li_plain", variant_id: "var_2", quantity: 2, metadata: null },
      subLine("li_sub2", "var_3"),
    ],
    shipping_address: address,
    billing_address: address,
    shipping_methods: [{ shipping_option_id: "so_1" }],
  }
  retrieve.mockImplementation(async (url: unknown) =>
    String(url).includes("attach-subscription-customer")
      ? {}
      : { cart: mixedCart }
  )
  update.mockResolvedValue({ cart: { id: "cart_1" } })
  createCart
    .mockResolvedValueOnce({ cart: { id: "sub_cart_1" } })
    .mockResolvedValueOnce({ cart: { id: "sub_cart_2" } })
  createLineItem.mockResolvedValue({ cart: {} })
  addShippingMethod.mockResolvedValue({ cart: {} })
  deleteLineItemSdk.mockResolvedValue({})

  await setAddresses(null, addressForm())

  expect(createCart).toHaveBeenCalledTimes(2)
  expect(createCart.mock.calls[0][0]).toMatchObject({
    region_id: "reg_1",
    email: "buyer@example.com",
    shipping_address: expect.objectContaining({ city: "Toronto" }),
  })
  // Entity fields from the source addresses must not leak into cart create:
  // Medusa's strict validator rejects them ("Unrecognized fields: 'id'").
  const sanitized = {
    first_name: "Aya",
    last_name: "Liang",
    company: null,
    address_1: "1 Main St",
    address_2: "",
    city: "Toronto",
    province: "ON",
    postal_code: "M5V 1J1",
    country_code: "ca",
    phone: null,
  }
  expect(createCart.mock.calls[0][0].shipping_address).toEqual(sanitized)
  expect(createCart.mock.calls[0][0].billing_address).toEqual(sanitized)
  expect(createCart.mock.calls[0][0].shipping_address).not.toHaveProperty("id")
  expect(createLineItem).toHaveBeenCalledWith(
    "sub_cart_1",
    expect.objectContaining({
      variant_id: "var_1",
      quantity: 1,
      metadata: expect.objectContaining({ is_subscription: true }),
    }),
    {},
    {}
  )
  expect(createLineItem).toHaveBeenCalledWith(
    "sub_cart_2",
    expect.objectContaining({ variant_id: "var_3", quantity: 1 }),
    {},
    {}
  )
  expect(addShippingMethod).toHaveBeenCalledWith(
    "sub_cart_1",
    { option_id: "so_1" },
    {},
    {}
  )
  expect(addShippingMethod).toHaveBeenCalledWith(
    "sub_cart_2",
    { option_id: "so_1" },
    {},
    {}
  )
  const attachUrls = retrieve.mock.calls
    .map((call: unknown[]) => String(call[0]))
    .filter((url: string) => url.includes("attach-subscription-customer"))
  expect(attachUrls).toEqual([
    "/store/carts/sub_cart_1/attach-subscription-customer",
    "/store/carts/sub_cart_2/attach-subscription-customer",
  ])
  expect(syncSubscriptionPricing).toHaveBeenCalledWith("sub_cart_1")
  expect(syncSubscriptionPricing).toHaveBeenCalledWith("sub_cart_2")
  expect(deleteLineItemSdk).toHaveBeenCalledWith("cart_1", "li_sub1", {}, {})
  expect(deleteLineItemSdk).toHaveBeenCalledWith("cart_1", "li_sub2", {}, {})
  expect(createLineItem.mock.invocationCallOrder[0]).toBeLessThan(
    deleteLineItemSdk.mock.invocationCallOrder[0]
  )
  expect(setCartId).toHaveBeenCalledWith("sub_cart_1")
  expect(setPendingCartIds).toHaveBeenCalledWith(["sub_cart_2", "cart_1"])
})

it("setAddresses keeps a mixed cart whole when single checkout is enabled", async () => {
  vi.stubEnv("NEXT_PUBLIC_MIXED_SUBSCRIPTION_CHECKOUT_ENABLED", "true")
  try {
    const cart = {
      id: "cart_1",
      region_id: "reg_1",
      email: "buyer@example.com",
      currency_code: "usd",
      completed_at: null,
      customer_id: "cus_1",
      sales_channel: { metadata: null },
      items: [
        {
          id: "li_sub1",
          variant_id: "var_1",
          quantity: 1,
          metadata: {
            is_subscription: true,
            frequency_interval: "week",
            frequency_value: 4,
          },
        },
        {
          id: "li_plain",
          variant_id: "var_2",
          quantity: 2,
          metadata: null,
        },
      ],
    }
    retrieve.mockResolvedValue({ cart })
    update.mockResolvedValue({ cart })

    await setAddresses(null, addressForm())

    expect(createCart).not.toHaveBeenCalled()
    expect(createLineItem).not.toHaveBeenCalled()
    expect(deleteLineItemSdk).not.toHaveBeenCalled()
    expect(setCartId).not.toHaveBeenCalled()
    expect(setPendingCartIds).not.toHaveBeenCalled()
  } finally {
    vi.unstubAllEnvs()
  }
})

it("setAddresses leaves a single-subscription cart unsplit", async () => {  const cart = {
    id: "cart_1",
    region_id: "reg_1",
    email: "buyer@example.com",
    currency_code: "usd",
    completed_at: null,
    customer_id: "cus_1",
    sales_channel: { metadata: null },
    items: [
      {
        id: "li_sub1",
        variant_id: "var_1",
        quantity: 1,
        metadata: {
          is_subscription: true,
          frequency_interval: "week",
          frequency_value: 4,
        },
      },
    ],
  }
  retrieve.mockResolvedValue({ cart })

  await setAddresses(null, addressForm())

  expect(createCart).not.toHaveBeenCalled()
  expect(createLineItem).not.toHaveBeenCalled()
  expect(deleteLineItemSdk).not.toHaveBeenCalled()
  expect(setCartId).not.toHaveBeenCalled()
  expect(setPendingCartIds).not.toHaveBeenCalled()
})

it("retrieveCart appends additive +sales_channel fields and rejects wholesale carts", async () => {
  retrieve.mockResolvedValue({
    cart: { id: "cart_1", customer_id: "cus_1", sales_channel: { metadata: null } },
  })
  const retailCart = await retrieveCart("cart_1")
  expect(retailCart?.id).toBe("cart_1")
  expect(retrieve).toHaveBeenCalledWith(
    "/store/carts/cart_1",
    expect.objectContaining({
      query: {
        fields: expect.stringContaining(",+sales_channel.id,+sales_channel.metadata"),
      },
    })
  )

  retrieve.mockResolvedValue({
    cart: {
      id: "cart_ws",
      sales_channel: { metadata: { handle: "wholesale" } },
    },
  })
  expect(await retrieveCart("cart_ws")).toBeNull()
})

it("retrieveCart clears the cookie and returns null for a completed cart", async () => {
  retrieve.mockResolvedValue({
    cart: {
      id: "cart_1",
      completed_at: "2026-12-10T00:00:00Z",
      sales_channel: { metadata: null },
    },
  })
  expect(await retrieveCart("cart_1")).toBeNull()
  expect(removeCartId).toHaveBeenCalledTimes(1)

  // An uncompleted cart is returned as today and the cookie is left alone.
  vi.mocked(removeCartId).mockClear()
  retrieve.mockResolvedValue({
    cart: { id: "cart_1", completed_at: null, sales_channel: { metadata: null } },
  })
  expect(await retrieveCart("cart_1")).toMatchObject({ id: "cart_1" })
  expect(removeCartId).not.toHaveBeenCalled()
})

it("retrieveCart fetches completed_at even with restricted fields and clears completed carts", async () => {
  retrieve.mockResolvedValue({
    cart: {
      id: "cart_1",
      completed_at: "2026-12-10T00:00:00Z",
      sales_channel: { metadata: null },
    },
  })
  expect(await retrieveCart("cart_1", "id,region_id,metadata")).toBeNull()
  expect(removeCartId).toHaveBeenCalledTimes(1)
  expect(retrieve).toHaveBeenCalledWith(
    "/store/carts/cart_1",
    expect.objectContaining({
      query: {
        fields: expect.stringContaining("completed_at"),
      },
    })
  )
})

it("retrieveCart still returns null when clearing a completed cart's cookie fails", async () => {
  retrieve.mockResolvedValue({
    cart: {
      id: "cart_1",
      completed_at: "2026-12-10T00:00:00Z",
      sales_channel: { metadata: null },
    },
  })
  vi.mocked(removeCartId).mockRejectedValue(new Error("cookie unavailable"))
  await expect(retrieveCart("cart_1")).resolves.toBeNull()
})

it("setAddresses preserves shipping and billing address_2", async () => {
  const form = new FormData()
  form.set("email", "buyer@example.com")
  form.set("shipping_address.address_1", "100 Main St")
  form.set("shipping_address.address_2", "Suite 4B")
  form.set("shipping_address.country_code", "us")
  form.set("billing_address.address_1", "200 Oak Ave")
  form.set("billing_address.address_2", "Unit 9")
  form.set("billing_address.country_code", "us")
  await setAddresses(null, form)
  expect(update).toHaveBeenCalledWith(
    "cart_1",
    expect.objectContaining({
      shipping_address: expect.objectContaining({
        address_1: "100 Main St",
        address_2: "Suite 4B",
      }),
      billing_address: expect.objectContaining({
        address_1: "200 Oak Ave",
        address_2: "Unit 9",
      }),
    }),
    {},
    {}
  )
})

it("retrieveCart appends additive +sales_channel fields and rejects wholesale carts", async () => {
  retrieve.mockResolvedValue({
    cart: { id: "cart_1", customer_id: "cus_1", sales_channel: { metadata: null } },
  })
  const retailCart = await retrieveCart("cart_1")
  expect(retailCart?.id).toBe("cart_1")
  expect(retrieve).toHaveBeenCalledWith(
    "/store/carts/cart_1",
    expect.objectContaining({
      query: {
        fields: expect.stringContaining(",+sales_channel.id,+sales_channel.metadata"),
      },
    })
  )

  retrieve.mockResolvedValue({
    cart: {
      id: "cart_ws",
      sales_channel: { metadata: { handle: "wholesale" } },
    },
  })
  expect(await retrieveCart("cart_ws")).toBeNull()
})

it("re-syncs the subscription discount after a region change", async () => {
  process.env.NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED = "true"
  vi.mocked(getRegion).mockResolvedValue({ id: "reg_ca" } as never)
  update.mockResolvedValue({
    cart: { id: "cart_1", items: [{ metadata: { is_subscription: true } }] },
  })

  await updateRegion("ca", "/products/ceremonial-matcha")

  expect(update).toHaveBeenCalledWith("cart_1", { region_id: "reg_ca" }, {}, {})
  expect(syncSubscriptionPricing).toHaveBeenCalledWith("cart_1")

  delete process.env.NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED
})

it("leaves one-time carts alone on a region change", async () => {
  process.env.NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED = "true"
  vi.mocked(getRegion).mockResolvedValue({ id: "reg_ca" } as never)
  update.mockResolvedValue({ cart: { id: "cart_1", items: [{}] } })

  await updateRegion("ca", "/products/ceremonial-matcha")

  expect(syncSubscriptionPricing).not.toHaveBeenCalled()

  delete process.env.NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED
})

describe("placeOrder pending-cart queue", () => {
  const order = {
    type: "order",
    order: { id: "order_1", shipping_address: { country_code: "CA" } },
  }

  it("advances the split-checkout queue past the completed cart", async () => {
    complete.mockResolvedValue(order)
    await placeOrder("cart_1")
    expect(advanceCartQueue).toHaveBeenCalledWith("cart_1")
    expect(redirect).toHaveBeenCalledWith("/ca/order/order_1/confirmed")
  })

  it("uses the cookie cart when no id is passed", async () => {
    complete.mockResolvedValue(order)
    await placeOrder()
    expect(advanceCartQueue).toHaveBeenCalledWith("cart_1")
  })

  it("leaves the queue alone when completion fails", async () => {
    complete.mockRejectedValue(completeRefusal("Cart is pending approval"))
    await expect(placeOrder("cart_1")).rejects.toThrow()
    expect(advanceCartQueue).not.toHaveBeenCalled()
  })
})

describe("placeOrder claimable-order cookie", () => {
  const order = {
    type: "order",
    order: { id: "order_9", shipping_address: { country_code: "US" } },
  }

  it("remembers the order and its cart for a guest so a later signup can claim it", async () => {
    complete.mockResolvedValue(order)
    await placeOrder("cart_9")
    expect(setClaimableOrder).toHaveBeenCalledWith({
      order_id: "order_9",
      cart_id: "cart_9",
    })
  })

  it("does not remember the order for a signed-in customer", async () => {
    getAuthHeaders.mockResolvedValue({ authorization: "Bearer tok" })
    complete.mockResolvedValue(order)
    await placeOrder("cart_9")
    expect(setClaimableOrder).not.toHaveBeenCalled()
  })

  it("does not remember anything when the cart did not become an order", async () => {
    complete.mockResolvedValue({ type: "cart", cart: { id: "cart_9" } })
    await placeOrder("cart_9")
    expect(setClaimableOrder).not.toHaveBeenCalled()
  })

  it("still redirects when the cookie cannot be written", async () => {
    setClaimableOrder.mockRejectedValue(new Error("cookies are read-only"))
    complete.mockResolvedValue(order)
    await placeOrder("cart_9")
    expect(redirect).toHaveBeenCalledWith("/us/order/order_9/confirmed")
  })
})

it("keeps carts out of the shared server cache, including guest carts", async () => {
  await retrieveCart()
  expect(retrieve).toHaveBeenCalledWith(
    "/store/carts/cart_1",
    expect.objectContaining({ cache: "no-store" })
  )
})
