import {
  planSampleDescription,
  planWholesaleShipping,
  wholesalePrices,
  type ShippingOptionFacts,
} from "../wholesale-shipping-policy"

const CHANNEL = "sc_wholesale"
let seq = 0
type Row = ReturnType<typeof price>
const price = (currency_code: string, amount: number, rules: [string, string, string][] = []) => ({
  id: `price_${++seq}`,
  currency_code,
  amount,
  price_rules: rules.map(([attribute, operator, value]) => ({ attribute, operator, value })),
})

const retail = () => [
  price("usd", 5),
  price("cad", 7),
  price("usd", 0, [["item_total", "gte", "60"]]),
  price("cad", 0, [["item_total", "gte", "80"]]),
]
const storeRules = [
  { attribute: "enabled_in_store", operator: "eq", value: "true" },
  { attribute: "is_return", operator: "eq", value: "false" },
]
const standard = (prices: Row[], rules: unknown[] = storeRules): ShippingOptionFacts => ({
  id: "so_standard",
  service_zone_id: "sz_1",
  shipping_profile_id: "sp_1",
  provider_id: "manual_manual",
  type: { code: "standard" },
  rules: rules as ShippingOptionFacts["rules"],
  price_set: { id: "ps_standard", prices },
})
const express: ShippingOptionFacts = {
  id: "so_express",
  type: { code: "express" },
  price_set: { id: "ps_express", prices: [price("usd", 15), price("cad", 20)] },
}

/** What the standard option's prices are once the plan has been applied. */
const applied = (prices: Row[], plan: ReturnType<typeof planWholesaleShipping>) => {
  const removed = new Set(plan?.remove ?? [])
  const rows = (plan?.add ?? []).map(({ currency_code, amount, rules }) =>
    price(
      currency_code,
      amount,
      Object.entries(rules).flatMap(([attribute, value]) =>
        typeof value === "string"
          ? [[attribute, "eq", value] as [string, string, string]]
          : value.map((r) => [attribute, r.operator, String(r.value)] as [string, string, string]),
      ),
    ),
  )
  return [...prices.filter(({ id }) => !removed.has(id)), ...rows]
}
const freeOption = (): ShippingOptionFacts => ({
  id: "so_free",
  service_zone_id: "sz_1",
  type: { code: "free" },
  price_set: { id: "ps_free", prices: [price("usd", 0), price("cad", 0)] },
})
const withKindRule = [
  ...storeRules,
  { attribute: "wholesale_shipping_kind", operator: "nin", value: ["first_order", "standing_order"] },
]

describe("wholesalePrices", () => {
  it("prices every item total once, per currency", () => {
    expect(
      wholesalePrices("cad", CHANNEL).map(({ amount, rules }) => [amount, rules.item_total]),
    ).toEqual([
      [12, [{ operator: "lte", value: 0 }]],
      [18, [{ operator: "gt", value: 0 }, { operator: "lt", value: 350 }]],
      [0, [{ operator: "gte", value: 350 }]],
    ])
  })

  it("gives every price more rules than the retail free-over price", () => {
    for (const { rules } of wholesalePrices("usd", CHANNEL)) {
      const count = Object.values(rules).reduce<number>(
        (sum, rule) => sum + (typeof rule === "string" ? 1 : rule.length),
        0,
      )
      expect(count).toBeGreaterThanOrEqual(2)
    }
  })
})

describe("planWholesaleShipping", () => {
  it("adds the tiers, the rule that hides the option, and the free option", () => {
    const plan = planWholesaleShipping([standard(retail()), express], CHANNEL)!
    expect(plan).toMatchObject({ standardOptionId: "so_standard", priceSetId: "ps_standard", remove: [] })
    expect(plan.add).toEqual([...wholesalePrices("usd", CHANNEL), ...wholesalePrices("cad", CHANNEL)])
    expect(plan.addRules).toEqual([
      {
        attribute: "wholesale_shipping_kind",
        operator: "nin",
        value: ["first_order", "standing_order"],
        shipping_option_id: "so_standard",
      },
    ])
    expect(plan.createFree).toMatchObject({
      name: "Free Shipping",
      price_type: "flat",
      provider_id: "manual_manual",
      service_zone_id: "sz_1",
      shipping_profile_id: "sp_1",
      type: { code: "free" },
      prices: [
        { currency_code: "usd", amount: 0 },
        { currency_code: "cad", amount: 0 },
      ],
      rules: [
        ...storeRules,
        { attribute: "wholesale_shipping_kind", operator: "in", value: ["first_order", "standing_order"] },
      ],
    })
  })

  it("replaces the channel-wide free price of release 2026-12-05", () => {
    const old = price("usd", 0, [["sales_channel_id", "eq", CHANNEL]])
    const oldCad = price("cad", 0, [["sales_channel_id", "eq", CHANNEL]])
    const plan = planWholesaleShipping([standard([...retail(), old, oldCad])], CHANNEL)!
    expect(plan.remove).toEqual([old.id, oldCad.id])
    expect(plan.add).toHaveLength(6)
  })

  it("keeps free prices for other channels and rules", () => {
    const other = price("usd", 0, [["sales_channel_id", "eq", "sc_other"]])
    expect(planWholesaleShipping([standard([...retail(), other])], CHANNEL)!.remove).toEqual([])
  })

  it("reaches the same end state from either starting point, and then does nothing", () => {
    const after12_05 = [
      ...retail(),
      price("usd", 0, [["sales_channel_id", "eq", CHANNEL]]),
      price("cad", 0, [["sales_channel_id", "eq", CHANNEL]]),
    ]
    for (const start of [retail(), after12_05]) {
      const ending = applied(start, planWholesaleShipping([standard(start)], CHANNEL))
      expect(ending).toHaveLength(4 + 6)
      expect(planWholesaleShipping([standard(ending, withKindRule), freeOption()], CHANNEL)).toBeNull()
    }
  })

  it("rewrites a policy price whose amount changed and keeps the rest", () => {
    const first = applied(retail(), planWholesaleShipping([standard(retail())], CHANNEL))
    const drifted = first.map((p) => (p.currency_code === "usd" && p.amount === 15 ? { ...p, amount: 20 } : p))
    const plan = planWholesaleShipping([standard(drifted, withKindRule), freeOption()], CHANNEL)!
    expect(plan.remove).toEqual([drifted.find((p) => p.amount === 20)!.id])
    expect(plan.add).toEqual([expect.objectContaining({ currency_code: "usd", amount: 15 })])
    expect([plan.addRules, plan.createFree]).toEqual([[], null])
  })

  it("adds only the missing rule or option", () => {
    const ending = applied(retail(), planWholesaleShipping([standard(retail())], CHANNEL))
    const noOption = planWholesaleShipping([standard(ending, withKindRule)], CHANNEL)!
    expect([noOption.remove, noOption.add, noOption.addRules]).toEqual([[], [], []])
    expect(noOption.createFree).not.toBeNull()
    const noRule = planWholesaleShipping([standard(ending), freeOption()], CHANNEL)!
    expect(noRule.addRules).toHaveLength(1)
    expect(noRule.createFree).toBeNull()
  })

  it("prices only the currencies the option has", () => {
    const usdOnly = [price("usd", 5), price("usd", 0, [["item_total", "gte", "60"]])]
    const plan = planWholesaleShipping([standard(usdOnly)], CHANNEL)!
    expect(new Set(plan.add.map(({ currency_code }) => currency_code))).toEqual(new Set(["usd"]))
    expect(plan.createFree!.prices).toEqual([{ currency_code: "usd", amount: 0 }])
  })

  it("finds the standard option by its code once retail's free-over prices are gone", () => {
    const afterRetail = [price("usd", 5), price("cad", 7)]
    const rules = [...storeRules, { attribute: "free_shipping", operator: "nin", value: ["true"] }]
    const plan = planWholesaleShipping([express, standard(afterRetail, rules)], CHANNEL)!
    expect(plan.standardOptionId).toBe("so_standard")
    expect(plan.add).toHaveLength(6)
    // The free option is the wholesale one: it must not inherit retail's rule.
    expect(plan.createFree!.rules).toEqual([
      ...storeRules,
      { attribute: "wholesale_shipping_kind", operator: "in", value: ["first_order", "standing_order"] },
    ])
  })

  it("keeps choosing the same option among several standard ones", () => {
    const other = { ...standard([price("usd", 5)], storeRules), id: "so_other", service_zone_id: "sz_2" }
    const pricedRetail = standard(retail())
    // Before release 2026-12-10: the option with the retail free-over price.
    expect(planWholesaleShipping([other, pricedRetail], CHANNEL)!.standardOptionId).toBe("so_standard")
    // After it: the one the policy already priced, wherever it sits in the list.
    const policied = standard(applied(retail().slice(0, 2), planWholesaleShipping([standard(retail())], CHANNEL)), withKindRule)
    expect(planWholesaleShipping([other, policied], CHANNEL)!.standardOptionId).toBe("so_standard")
    // With neither, the first coded "standard".
    expect(planWholesaleShipping([other, standard([price("usd", 5)])], CHANNEL)!.standardOptionId).toBe("so_other")
  })

  it("does nothing without a standard option", () => {
    const returns: ShippingOptionFacts = { id: "so_return", price_set: { id: "ps2", prices: [price("usd", 0)] } }
    expect(planWholesaleShipping([express, returns, { id: "so", price_set: null }], CHANNEL)).toBeNull()
  })
})

describe("planSampleDescription", () => {
  const old = "Taste every tea.\n\nOne free box per business, with free shipping. For staff to taste. Not for resale."

  it("drops the free shipping promise", () => {
    expect(planSampleDescription(old)).toBe(
      "Taste every tea.\n\nOne free box per business; you pay shipping. For staff to taste. Not for resale.",
    )
  })

  it("leaves a current or hand-edited description alone", () => {
    expect(planSampleDescription(planSampleDescription(old))).toBeNull()
    expect(planSampleDescription("Custom text")).toBeNull()
    expect(planSampleDescription(null)).toBeNull()
  })
})
