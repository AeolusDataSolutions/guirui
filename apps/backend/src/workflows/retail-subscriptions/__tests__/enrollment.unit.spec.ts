jest.mock("../../../utils/retail-renewal-shipping", () => ({ resolveRetailRenewalShipping: jest.fn().mockResolvedValue({ shipping_option_id: "so_1", amount: 8, currency_code: "cad" }) }))

import { assertCheckoutEnrollment, assertEnrollment, assertInitializedSubscriptionProvider, assertMixedEnrollment, assertSubscriptionProvider, expectedSubscriptionProviderId, hasSubscription } from "../enrollment"

const cart = {
  id: "cart_1", customer_id: "cus_1", region_id: "reg_1",
  shipping_address: { country_code: "CA" },
  items: [{ quantity: 1, metadata: { is_subscription: true, frequency_interval: "week", frequency_value: 4 }, variant: { id: "var_1", sku: "GR-CM-R30", product: { id: "prod_1" } } }],
}
const graph = jest.fn(async ({ entity }: { entity: string }) => ({ data: entity === "region" ? [{ id: "reg_1", currency_code: "cad", countries: [{ iso_2: "ca" }] }] : entity === "product_variant" ? [{ calculated_price: { calculated_amount: 28 } }] : [{ allowed_frequencies: [{ interval: "week", value: 4 }], discount_per_frequency: [{ interval: "week", value: 4, discount_type: "percentage", discount_value: 10 }] }] }))
const container = { resolve: () => ({ graph }) } as never

describe("retail subscription enrollment", () => {
  beforeEach(() => {
    process.env.SUBSCRIPTION_ENROLLMENT_ENABLED = "true"
    process.env.TIN_REFILL_SUBSCRIPTIONS_ENABLED = "true"
    process.env.SUBSCRIPTION_ENROLLMENT_COUNTRIES = "ca, US"
    graph.mockClear()
  })
  afterAll(() => {
    delete process.env.SUBSCRIPTION_ENROLLMENT_ENABLED
    delete process.env.TIN_REFILL_SUBSCRIPTIONS_ENABLED
    delete process.env.SUBSCRIPTION_ENROLLMENT_COUNTRIES
  })
  it("accepts an owned pilot variant with matching country and cadence", async () => {
    expect(hasSubscription(cart)).toBe(true)
    await expect(assertEnrollment(container, cart, "cus_1", true)).resolves.toMatchObject({ shipping_option_id: "so_1" })
  })
  it.each(["GR-CM-R30", "GR-HJ-R30"])("accepts the eligible refill SKU %s", async (sku) => {
    const [item] = cart.items
    const refillCart = { ...cart, items: [{ ...item, variant: { ...item.variant, sku } }] }
    await expect(assertEnrollment(container, refillCart, "cus_1", true)).resolves.toMatchObject({ shipping_option_id: "so_1" })
  })
  it.each(["GR-CM-S12", "GR-HJ-S12"])("rejects the retired 12 Sticks SKU %s", async (sku) => {
    const [item] = cart.items
    const retiredCart = { ...cart, items: [{ ...item, variant: { ...item.variant, sku } }] }
    await expect(assertEnrollment(container, retiredCart, "cus_1", true)).rejects.toThrow()
  })
  it.each([["GR-CM-T30", "GR-CM-R30"], ["GR-HJ-T30", "GR-HJ-R30"]])("uses the matching refill offer for %s", async (starterSku, refillSku) => {
    const calls: { entity: string; filters: Record<string, unknown> }[] = []
    const query = { graph: async (input: { entity: string; filters: Record<string, unknown> }) => {
      calls.push(input)
      if (input.entity === "region") return { data: [{ id: "reg_1", currency_code: "cad", countries: [{ iso_2: "ca" }] }] }
      if (input.entity === "product_variant" && input.filters.sku) return { data: [{ id: "refill_1", sku: refillSku, product: { id: "prod_1" } }] }
      if (input.entity === "product_variant") return { data: [{ id: "refill_1", calculated_price: { calculated_amount: 28 } }] }
      return { data: [{ allowed_frequencies: [{ interval: "week", value: 4 }], discount_per_frequency: [{ interval: "week", value: 4, discount_type: "percentage", discount_value: 10 }] }] }
    } }
    const item = { ...cart.items[0], variant: { ...cart.items[0].variant, sku: starterSku } }
    await expect(assertEnrollment({ resolve: () => query } as never, { ...cart, items: [item] }, "cus_1", true)).resolves.toMatchObject({ shipping_option_id: "so_1" })
    expect(calls.find((call) => call.entity === "product_variant")?.filters.sku).toEqual([refillSku])
    expect(calls.find((call) => call.entity === "plan_offer")?.filters.variant_id).toBe("refill_1")
  })
  it.each(["fixed-first", "missing-price", "null-discount", "empty-discount"])("rejects a starter payment when %s", async (failure) => {
    const query = { graph: async ({ entity, filters }: { entity: string; filters: Record<string, unknown> }) => {
      if (entity === "region") return { data: [{ id: "reg_1", currency_code: "cad", countries: [{ iso_2: "ca" }] }] }
      if (entity === "product_variant" && filters.sku) return { data: [{ id: "refill_1", product: { id: "prod_1" } }] }
      if (entity === "product_variant") return { data: failure === "missing-price" ? [{}] : [{ calculated_price: { calculated_amount: 28 } }] }
      return { data: [{ allowed_frequencies: [{ interval: "week", value: 4 }], discount_per_frequency: [{ interval: "week", value: 4, discount_type: failure === "fixed-first" ? "fixed" : "percentage", discount_value: failure === "null-discount" ? null : failure === "empty-discount" ? "" : 10 }, { interval: "week", value: 4, discount_type: "percentage", discount_value: 10 }] }] }
    } }
    const item = { ...cart.items[0], variant: { ...cart.items[0].variant, sku: "GR-CM-T30" } }
    await expect(assertEnrollment({ resolve: () => query } as never, { ...cart, items: [item] }, "cus_1", true)).rejects.toThrow()
  })
  it("rejects a starter if its refill belongs to another product", async () => {
    const query = { graph: async ({ entity }: { entity: string }) => ({ data: entity === "region" ? [{ countries: [{ iso_2: "ca" }] }] : [{ id: "refill_1", product: { id: "other" } }] }) }
    const item = { ...cart.items[0], variant: { ...cart.items[0].variant, sku: "GR-CM-T30" } }
    await expect(assertEnrollment({ resolve: () => query } as never, { ...cart, items: [item] }, "cus_1", true)).rejects.toThrow("refill is unavailable")
  })
  it("fails closed when disabled and rejects another customer", async () => {
    process.env.SUBSCRIPTION_ENROLLMENT_ENABLED = "false"
    await expect(assertEnrollment(container, cart, "cus_1", true)).rejects.toThrow()
    await expect(assertEnrollment(container, cart, "cus_2", true)).rejects.toThrow()
  })
  it("rejects missing shipping, an outside country, and unapproved SKUs", async () => {
    await expect(assertEnrollment(container, { ...cart, shipping_address: {} }, "cus_1", true)).rejects.toThrow()
    await expect(assertEnrollment(container, { ...cart, shipping_address: { country_code: "gb" } }, "cus_1", true)).rejects.toThrow()
    await expect(assertEnrollment(container, { ...cart, items: [{ ...cart.items[0], variant: { ...cart.items[0].variant, sku: "OTHER" } }] }, "cus_1", true)).rejects.toThrow()
  })
  it("prices a guest cart when the caller allows guests, and never a completed one", async () => {
    const guestCart = { ...cart, customer_id: undefined }
    await expect(assertEnrollment(container, guestCart, undefined, false, { allowGuest: true })).resolves.toBeUndefined()
    // Checkout creates a customer record from the typed email; an anonymous
    // caller must still be able to price that cart.
    await expect(assertEnrollment(container, cart, undefined, false, { allowGuest: true })).resolves.toBeUndefined()
    // Completed carts are off limits to anonymous callers.
    await expect(assertEnrollment(container, { ...cart, completed_at: "2026-01-01T00:00:00Z" }, undefined, false, { allowGuest: true })).rejects.toThrow("Cart not found")
    // A bearer token that does not own the cart is rejected as before.
    await expect(assertEnrollment(container, cart, "cus_2", false, { allowGuest: true })).rejects.toThrow("Cart not found")
    // Enrollment (submit) keeps the strict rule.
    await expect(assertEnrollment(container, guestCart, undefined, true, { allowGuest: false })).rejects.toThrow("Cart not found")
  })
  it("allows an anonymous caller on a linked, uncompleted cart only", async () => {
    // A guest cart linked to a customer record (created from the checkout
    // email) may enroll anonymously at submit time.
    await expect(assertEnrollment(container, cart, undefined, true, { allowLinkedCustomer: true })).resolves.toMatchObject({ shipping_option_id: "so_1" })
    // Completed carts are off limits to anonymous callers.
    await expect(assertEnrollment(container, { ...cart, completed_at: "2026-01-01T00:00:00Z" }, undefined, true, { allowLinkedCustomer: true })).rejects.toThrow("Cart not found")
    // A signed-in caller that does not match the linked customer still fails closed.
    await expect(assertEnrollment(container, cart, "cus_2", true, { allowLinkedCustomer: true })).rejects.toThrow("Cart not found")
    // An unlinked guest cart still needs the attach step first.
    await expect(assertEnrollment(container, { ...cart, customer_id: undefined }, undefined, true, { allowLinkedCustomer: true })).rejects.toThrow("Cart not found")
  })
  it("allows an anonymous linked guest on a completed cart only with the completed allowance", async () => {
    const completedCart = { ...cart, completed_at: "2026-01-01T00:00:00Z" }
    // Without the completed allowance, anonymous linked guests stay rejected
    // on completed carts (the plugin's allow_completed path is submit-only).
    await expect(assertEnrollment(container, completedCart, undefined, true, { allowLinkedCustomer: true })).rejects.toThrow("Cart not found")
    // The allowance alone does not link a cart; allowLinkedCustomer is still required.
    await expect(assertEnrollment(container, completedCart, undefined, true, { allowCompletedLinkedGuest: true })).rejects.toThrow("Cart not found")
    // With both, a completed linked cart resolves like the signed-in owner case.
    await expect(assertEnrollment(container, completedCart, undefined, true, { allowLinkedCustomer: true, allowCompletedLinkedGuest: true })).resolves.toMatchObject({ shipping_option_id: "so_1" })
    // A mismatched signed-in caller still fails closed with the allowance.
    await expect(assertEnrollment(container, completedCart, "cus_2", true, { allowLinkedCustomer: true, allowCompletedLinkedGuest: true })).rejects.toThrow("Cart not found")
    // An unlinked completed cart stays rejected even with the allowance.
    await expect(assertEnrollment(container, { ...completedCart, customer_id: undefined }, undefined, true, { allowLinkedCustomer: true, allowCompletedLinkedGuest: true })).rejects.toThrow("Cart not found")
  })
  it("rejects a cadence absent from the active variant offer", async () => {
    const item = { ...cart.items[0], metadata: { ...cart.items[0].metadata, frequency_value: 8 } }
    await expect(assertEnrollment(container, { ...cart, items: [item] }, "cus_1", true)).rejects.toThrow()
  })
  it("accepts a mixed cart only through the mixed check and only behind the flag", async () => {
    const oneTime = { quantity: 2, metadata: {}, variant: { id: "var_ot", sku: "GR-CM-S30", product: { id: "prod_2" } } }
    const starter = { ...cart.items[0], variant: { ...cart.items[0].variant, id: "var_tin", sku: "GR-CM-T30" } }
    const refill = { ...cart.items[0] }
    const mixed = { ...cart, items: [oneTime, starter, refill] }
    const query = { graph: async ({ entity, filters }: { entity: string; filters: Record<string, unknown> }) => {
      if (entity === "region") return { data: [{ id: "reg_1", currency_code: "cad", countries: [{ iso_2: "ca" }] }] }
      if (entity === "product_variant" && filters.sku) return { data: [{ id: "refill_1", sku: (filters.sku as string[])[0], product: { id: "prod_1" } }] }
      if (entity === "product_variant") return { data: [{ id: "refill_1", calculated_price: { calculated_amount: 28 } }] }
      return { data: [{ allowed_frequencies: [{ interval: "week", value: 4 }], discount_per_frequency: [{ interval: "week", value: 4, discount_type: "percentage", discount_value: 10 }] }] }
    } }
    const mixedContainer = { resolve: () => query } as never
    process.env.MIXED_SUBSCRIPTION_CHECKOUT_ENABLED = "true"
    await expect(assertMixedEnrollment(mixedContainer, mixed, "cus_1", false)).resolves.toMatchObject({ subscriptionItems: expect.any(Array) })
    await expect(assertCheckoutEnrollment(mixedContainer, mixed, "cus_1", false)).resolves.toMatchObject({ subscriptionItems: expect.any(Array) })
    // The single-line path keeps refusing a mixed cart.
    await expect(assertEnrollment(mixedContainer, mixed, "cus_1", false)).rejects.toThrow("one eligible item")
    delete process.env.MIXED_SUBSCRIPTION_CHECKOUT_ENABLED
    await expect(assertCheckoutEnrollment(mixedContainer, mixed, "cus_1", false)).rejects.toThrow("one eligible item")
  })
  it("rejects a mixed cart when one subscription line is not quantity one", async () => {
    const oneTime = { quantity: 1, metadata: {}, variant: { id: "var_ot", sku: "GR-CM-S30", product: { id: "prod_2" } } }
    const duplicated = { ...cart.items[0], quantity: 2 }
    await expect(assertMixedEnrollment(container, { ...cart, items: [oneTime, duplicated] }, "cus_1", false)).rejects.toThrow("quantity 1")
  })
})

describe("subscription payment providers", () => {
  it("derives the expected provider per country", () => {
    expect(expectedSubscriptionProviderId("us")).toBe("pp_stripe_stripe")
    expect(expectedSubscriptionProviderId("CA")).toBe("pp_stripe_stripe-ca")
    expect(expectedSubscriptionProviderId("gb")).toBeUndefined()
    expect(expectedSubscriptionProviderId(undefined)).toBeUndefined()
    expect(expectedSubscriptionProviderId(null)).toBeUndefined()
  })
  it("restricts each market to its Stripe account", () => {
    expect(() => assertSubscriptionProvider(cart, "pp_stripe_stripe-ca")).not.toThrow()
    expect(() => assertSubscriptionProvider(cart, "pp_stripe_stripe")).toThrow()
    const us = { ...cart, shipping_address: { country_code: "us" } }
    expect(() => assertSubscriptionProvider(us, "pp_stripe_stripe")).not.toThrow()
    expect(() => assertSubscriptionProvider(us, "pp_stripe_stripe-ca")).toThrow()
    expect(() => assertSubscriptionProvider(us, "pp_system_default")).toThrow()
  })
  it("validates the same selected session as subscription creation", () => {
    const sessions = [
      { id: "first", provider_id: "pp_stripe_stripe-ca", data: {} },
      { id: "selected", provider_id: "pp_system_default", data: { payment_method: "pm_1" } },
    ]
    expect(() => assertInitializedSubscriptionProvider({ ...cart, payment_collection: { payment_sessions: sessions } })).toThrow()
    sessions[1].provider_id = "pp_stripe_stripe-ca"
    expect(() => assertInitializedSubscriptionProvider({ ...cart, payment_collection: { payment_sessions: sessions } })).not.toThrow()
    expect(() => assertInitializedSubscriptionProvider(cart)).toThrow()
  })
})
