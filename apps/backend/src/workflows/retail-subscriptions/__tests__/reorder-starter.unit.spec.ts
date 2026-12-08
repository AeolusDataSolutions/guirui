import path from "path"

// Exercise the installed, patched Reorder resolver rather than duplicating it.
const { resolveProductSubscriptionConfig, resolveRecurringVariant } = require(path.join(
  process.cwd(), "node_modules/@reorderjs/reorder/.medusa/server/src/modules/plan-offer/utils/effective-config.js",
))

function containerFor(refills = [{ id: "refill", sku: "GR-CM-R30", title: "30g Refill", product: { id: "tea", title: "Matcha" } }]) {
  const calls: { entity: string; filters: Record<string, unknown> }[] = []
  const graph = async (input: { entity: string; filters: Record<string, unknown> }) => {
    calls.push(input)
    if (input.entity === "product_variant" && input.filters.id) return { data: [{ id: "tin", sku: "GR-CM-T30", title: "Tin", product: { id: "tea" } }] }
    if (input.entity === "product_variant") return { data: refills }
    return { data: [{ id: "offer", scope: "variant", product_id: "tea", variant_id: "refill", allowed_frequencies: [{ interval: "week", value: 4 }], discount_per_frequency: [{ interval: "week", value: 4, discount_type: "percentage", discount_value: 10 }] }] }
  }
  return { container: { resolve: () => ({ graph }) }, calls }
}

describe("patched Reorder starter resolution", () => {
  beforeEach(() => { process.env.TIN_REFILL_SUBSCRIPTIONS_ENABLED = "true" })
  afterAll(() => { delete process.env.TIN_REFILL_SUBSCRIPTIONS_ENABLED })
  it("resolves tin pricing and cadence from the refill offer while retaining starter identity", async () => {
    const { container, calls } = containerFor()
    // The recursive refill lookup must return the refill variant by ID.
    const query = container.resolve()
    const original = query.graph
    query.graph = async (input) => input.entity === "product_variant" && (input.filters.id as string[])?.[0] === "refill"
      ? { data: [{ id: "refill", sku: "GR-CM-R30", title: "30g Refill", product: { id: "tea" } }] }
      : original(input)
    container.resolve = () => query
    const config = await resolveProductSubscriptionConfig(container, { product_id: "tea", variant_id: "tin", allow_starter: true })
    expect(config.variant_id).toBe("tin")
    expect(config.discount_per_frequency[0].discount_value).toBe(10)
    expect(calls.find((call) => call.entity === "plan_offer")?.filters.variant_id).toBe("refill")
    const recurring = await resolveRecurringVariant(container, { product_id: "tea", variant_id: "tin" })
    expect(recurring.variant.id).toBe("refill")
    expect(recurring.starter.id).toBe("tin")
  })
  it("does not permit starter selection in recurring plan changes", async () => {
    const { container } = containerFor()
    const config = await resolveProductSubscriptionConfig(container, { product_id: "tea", variant_id: "tin" })
    expect(config.is_enabled).toBe(false)
  })
  it("rejects fixed-discount and product-scoped starter offers", async () => {
    for (const change of [{ scope: "product" }, ...[null, ""].map((discount_value) => ({ discount_per_frequency: [{ interval: "week", value: 4, discount_type: "percentage", discount_value }] })), { discount_per_frequency: [{ interval: "week", value: 4, discount_type: "fixed", discount_value: 10 }, { interval: "week", value: 4, discount_type: "percentage", discount_value: 10 }] }]) {
      const { container } = containerFor()
      const query = container.resolve()
      const original = query.graph
      query.graph = async (input) => {
        if (input.entity === "product_variant" && (input.filters.id as string[])?.[0] === "refill") return { data: [{ id: "refill", sku: "GR-CM-R30", product: { id: "tea" } }] }
        const result = await original(input)
        return input.entity === "plan_offer" ? { data: result.data.map((offer) => ({ ...offer, ...change })) } : result
      }
      container.resolve = () => query
      const config = await resolveProductSubscriptionConfig(container, { product_id: "tea", variant_id: "tin", allow_starter: true })
      expect(config.is_enabled).toBe(false)
    }
  })
  it("does not expose starter offers while the rollout gate is off", async () => {
    process.env.TIN_REFILL_SUBSCRIPTIONS_ENABLED = "false"
    const { container } = containerFor()
    const config = await resolveProductSubscriptionConfig(container, { product_id: "tea", variant_id: "tin", allow_starter: true })
    expect(config.is_enabled).toBe(false)
  })
  it("fails closed when the refill is missing or belongs to another product", async () => {
    for (const refills of [[], [{ id: "refill", sku: "GR-CM-R30", title: "Refill", product: { id: "other", title: "Other" } }]]) {
      await expect(resolveRecurringVariant(containerFor(refills).container, { product_id: "tea", variant_id: "tin" })).rejects.toThrow("refill unavailable")
    }
  })
})

describe("patched Reorder renewal items", () => {
  const { buildOrderItems } = require(path.join(
    process.cwd(), "node_modules/@reorderjs/reorder/.medusa/server/src/workflows/steps/process-renewal-cycle.js",
  ))
  const cart = { id: "cart", items: [{ variant_id: "tin", title: "Matcha", variant_title: "Tin", variant_sku: "GR-CM-T30", quantity: 1 }] }
  const subscription = { variant_id: "refill", product_id: "tea", product_snapshot: { product_title: "Matcha", variant_title: "30g Refill", sku: "GR-CM-R30", starter: { variant_id: "tin" } } }
  it("uses refill identity for a starter subscription while keeping quantity", () => {
    expect(buildOrderItems(cart, subscription, null)[0]).toMatchObject({ variant_id: "refill", variant_title: "30g Refill", variant_sku: "GR-CM-R30", quantity: 1 })
  })
  it("does not apply a future SKU before the pending change takes effect", () => {
    const pending = { ...subscription, pending_update_data: { sku: "GR-HJ-R30" } }
    expect(buildOrderItems(cart, pending, null)[0]).toMatchObject({ variant_id: "refill", variant_sku: "GR-CM-R30" })
  })
  it("preserves historic cart fields for existing subscriptions", () => {
    const legacy = { ...subscription, variant_id: "tin", product_snapshot: { ...subscription.product_snapshot, starter: null } }
    expect(buildOrderItems(cart, legacy, null)[0]).toMatchObject({ variant_id: "tin", variant_title: "Tin", variant_sku: "GR-CM-T30" })
  })
})
