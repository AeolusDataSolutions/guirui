import {
  buildRenewalTemplateCartInput,
  buildSubscriptionReference,
  planMixedSubscriptionCart,
  planSubscriptionCreation,
  subscriptionBaseFromOrderCode,
} from "../plan"

const refillLine = {
  id: "item_refill",
  quantity: 1,
  metadata: { is_subscription: true, frequency_interval: "week", frequency_value: 4 },
  variant: { id: "var_refill", sku: "GR-CM-R30", product: { id: "prod_1" } },
}
const starterLine = {
  id: "item_starter",
  quantity: 1,
  metadata: { is_subscription: true, frequency_interval: "week", frequency_value: 4 },
  variant: { id: "var_starter", sku: "GR-CM-T30", product: { id: "prod_1" } },
}
const oneTimeLine = {
  id: "item_one_time",
  quantity: 2,
  metadata: {},
  variant: { id: "var_one_time", sku: "GR-CM-S30", product: { id: "prod_2" } },
}

const mixedCart = {
  id: "cart_1",
  region_id: "reg_1",
  items: [oneTimeLine, starterLine, refillLine],
}

describe("mixed subscription cart plan", () => {
  it("accepts any one-time lines with one or more subscription lines", () => {
    const plan = planMixedSubscriptionCart(mixedCart, { tinRefillEnabled: true })
    expect(plan.subscriptionItems.map((item) => item.id)).toEqual(["item_starter", "item_refill"])
    expect(plan.oneTimeItems.map((item) => item.id)).toEqual(["item_one_time"])
  })

  it("rejects a cart with no subscription line", () => {
    expect(() => planMixedSubscriptionCart({ ...mixedCart, items: [oneTimeLine] })).toThrow("at least one subscription line")
  })

  it("rejects a subscription line with quantity other than one", () => {
    const items = mixedCart.items.map((item) => (item.id === refillLine.id ? { ...item, quantity: 2 } : item))
    expect(() => planMixedSubscriptionCart({ ...mixedCart, items }, { tinRefillEnabled: true })).toThrow("quantity 1")
  })

  it("rejects an unknown subscription SKU", () => {
    const items = mixedCart.items.map((item) => (item.id === refillLine.id ? { ...item, variant: { ...item.variant, sku: "RETIRED" } } : item))
    expect(() => planMixedSubscriptionCart({ ...mixedCart, items })).toThrow("Subscription product is unavailable")
  })

  it("requires the starter rollout gate for a starter tin", () => {
    expect(() => planMixedSubscriptionCart(mixedCart, { tinRefillEnabled: false })).toThrow("Subscription product is unavailable")
    expect(planMixedSubscriptionCart(mixedCart, { tinRefillEnabled: true }).subscriptionItems).toHaveLength(2)
  })

  it("rejects a subscription line without a region", () => {
    expect(() => planMixedSubscriptionCart({ ...mixedCart, region_id: null }, { tinRefillEnabled: true })).toThrow("Subscription region is unavailable")
  })

  it("rejects more than one payment provider on the cart", () => {
    const payment_collection = { payment_sessions: [{ provider_id: "pp_stripe_stripe" }, { provider_id: "pp_stripe_stripe-ca" }] }
    expect(() => planMixedSubscriptionCart({ ...mixedCart, payment_collection }, { tinRefillEnabled: true })).toThrow("one payment provider")
  })

  it("allows one initialized provider and an uninitialized cart", () => {
    expect(planMixedSubscriptionCart({ ...mixedCart, payment_collection: { payment_sessions: [{ provider_id: "pp_stripe_stripe" }] } }, { tinRefillEnabled: true }).subscriptionItems).toHaveLength(2)
    expect(planMixedSubscriptionCart({ ...mixedCart, payment_collection: { payment_sessions: [] } }, { tinRefillEnabled: true }).subscriptionItems).toHaveLength(2)
  })
})

describe("mixed subscription references", () => {
  it("keeps the first reference bare and suffixes the rest", () => {
    expect(buildSubscriptionReference("SUB-XGTM4D", 0)).toBe("SUB-XGTM4D")
    expect(buildSubscriptionReference("SUB-XGTM4D", 1)).toBe("SUB-XGTM4D-2")
    expect(buildSubscriptionReference("SUB-XGTM4D", 2)).toBe("SUB-XGTM4D-3")
  })

  it("turns an order code into the subscription base and rejects malformed codes", () => {
    expect(subscriptionBaseFromOrderCode("GR-XGTM4D")).toBe("SUB-XGTM4D")
    expect(subscriptionBaseFromOrderCode("gr-xgtm4d")).toBe("SUB-XGTM4D")
    expect(subscriptionBaseFromOrderCode("XGTM4D")).toBeNull()
    expect(subscriptionBaseFromOrderCode("GR-")).toBeNull()
    expect(subscriptionBaseFromOrderCode(undefined)).toBeNull()
  })
})

describe("mixed subscription idempotency", () => {
  const lines = [{ id: "line_1" }, { id: "line_2" }]

  it("selects only the lines without a subscription for this order", () => {
    const existing = [
      { id: "sub_1", metadata: { source_order_id: "order_1", source_line_item_id: "line_1" } },
      { id: "sub_other", metadata: { source_order_id: "order_2", source_line_item_id: "line_2" } },
    ]
    expect(planSubscriptionCreation(lines, existing, "order_1")).toMatchObject([
      { ordinal: 0, existing: { id: "sub_1" } },
      { ordinal: 1, existing: null },
    ])
  })

  it("adopts a legacy single subscription that has no line id", () => {
    const legacy = [{ id: "sub_legacy", metadata: { source_order_id: "order_1" } }]
    expect(planSubscriptionCreation([{ id: "line_1" }], legacy, "order_1")[0].existing).toMatchObject({ id: "sub_legacy" })
    expect(planSubscriptionCreation(lines, legacy, "order_1").every((entry) => !entry.existing)).toBe(true)
  })
})

describe("renewal template cart input", () => {
  it("puts a starter tin's renewal on the refill variant, quantity one, with no shipping method", () => {
    const starter = { id: "line_1", variant: { id: "var_tin", sku: "GR-CM-T30" }, metadata: { is_subscription: true, frequency_interval: "week", frequency_value: 4 } }
    const input = buildRenewalTemplateCartInput({
      order: {
        id: "order_1",
        customer_id: "cus_1",
        email: "buyer@example.com",
        region_id: "reg_1",
        currency_code: "usd",
        sales_channel_id: "sc_1",
        shipping_address: { first_name: "A", last_name: "B", address_1: "1 Main", city: "Seattle", country_code: "us", postal_code: "98101" },
        billing_address: { first_name: "A", last_name: "B", address_1: "1 Main", city: "Seattle", country_code: "us", postal_code: "98101" },
      },
      lineItemId: starter.id,
      lineMetadata: starter.metadata,
      // resolveRecurringVariant turns the starter tin into this refill.
      renewalVariantId: "var_refill",
    })

    expect(input.cart).toMatchObject({
      region_id: "reg_1",
      currency_code: "usd",
      customer_id: "cus_1",
      email: "buyer@example.com",
      sales_channel_id: "sc_1",
      metadata: { renewal_template: true, source_order_id: "order_1", source_line_item_id: "line_1" },
    })
    expect(input.cart).not.toHaveProperty("shipping_methods")
    expect(input.item).toEqual({
      variant_id: "var_refill",
      quantity: 1,
      metadata: { is_subscription: true, frequency_interval: "week", frequency_value: 4 },
    })
  })
})
