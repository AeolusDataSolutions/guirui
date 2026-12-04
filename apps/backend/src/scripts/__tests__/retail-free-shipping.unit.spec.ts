import {
  planRetailFreeShipping,
  type RetailOptionFacts,
} from "../retail-free-shipping"

let seq = 0
const price = (currency_code: string, amount: number, rules: [string, string, string][] = []) => ({
  id: `price_${++seq}`,
  currency_code,
  amount,
  price_rules: rules.map(([attribute, operator, value]) => ({ attribute, operator, value })),
})
const storeRules = [
  { attribute: "enabled_in_store", operator: "eq", value: "true" },
  { attribute: "is_return", operator: "eq", value: "false" },
]
const oldFree = () => [
  price("usd", 0, [["item_total", "gte", "60"]]),
  price("cad", 0, [["item_total", "gte", "80"]]),
]
const standard = (
  prices = [price("usd", 5), price("cad", 7), ...oldFree()],
  rules: unknown[] = storeRules,
  type: string | null = "standard",
): RetailOptionFacts => ({
  id: "so_standard",
  service_zone_id: "sz_1",
  shipping_profile_id: "sp_1",
  provider_id: "manual_manual",
  type: type ? { code: type } : null,
  rules: rules as RetailOptionFacts["rules"],
  price_set: { id: "ps_standard", prices },
})
const express: RetailOptionFacts = {
  id: "so_express",
  type: { code: "express" },
  price_set: { id: "ps_express", prices: [price("usd", 15)] },
}
const freeOption = (): RetailOptionFacts => ({
  id: "so_free",
  service_zone_id: "sz_1",
  type: { code: "free-standard" },
  price_set: { id: "ps_free", prices: [price("usd", 0), price("cad", 0)] },
})
const withRule = [...storeRules, { attribute: "free_shipping", operator: "nin", value: ["true"] }]

describe("planRetailFreeShipping", () => {
  it("drops the free-over prices, hides the standard option when free, and creates the free one", () => {
    const options = [standard(), express]
    const plan = planRetailFreeShipping(options)[0]
    expect(plan.standardOptionId).toBe("so_standard")
    expect(plan.removePriceIds).toHaveLength(2)
    expect(plan.addStandardRule).toEqual({
      attribute: "free_shipping",
      operator: "nin",
      value: ["true"],
      shipping_option_id: "so_standard",
    })
    expect(plan.createFreeOption).toMatchObject({
      name: "Free Standard Shipping",
      price_type: "flat",
      provider_id: "manual_manual",
      service_zone_id: "sz_1",
      shipping_profile_id: "sp_1",
      type: { code: "free-standard", label: "Free standard" },
      prices: [
        { currency_code: "usd", amount: 0 },
        { currency_code: "cad", amount: 0 },
      ],
      rules: [...storeRules, { attribute: "free_shipping", operator: "eq", value: "true" }],
    })
  })

  it("removes exactly the retail free-over prices", () => {
    const prices = [price("usd", 5), price("cad", 7), ...oldFree()]
    const plan = planRetailFreeShipping([standard(prices)])[0]
    expect(plan.removePriceIds).toEqual([prices[2].id, prices[3].id])
  })

  it("keeps free prices that name a sales channel (wholesale)", () => {
    const wholesale = price("usd", 0, [
      ["sales_channel_id", "eq", "sc_w"],
      ["item_total", "gte", "250"],
    ])
    const channelFree = price("usd", 0, [["sales_channel_id", "eq", "sc_w"]])
    const plan = planRetailFreeShipping([standard([price("usd", 5), wholesale, channelFree, ...oldFree()])])[0]
    expect(plan.removePriceIds).toHaveLength(2)
    expect(plan.removePriceIds).not.toContain(wholesale.id)
    expect(plan.removePriceIds).not.toContain(channelFree.id)
  })

  it("finds the standard option by its code, then by its retail free-over price", () => {
    const noCode = standard(undefined, storeRules, null)
    expect(planRetailFreeShipping([noCode, express])[0].standardOptionId).toBe("so_standard")
    const retitled = standard(undefined, storeRules, "ground")
    expect(planRetailFreeShipping([express, retitled])[0].standardOptionId).toBe("so_standard")
  })

  it("does nothing without a standard option", () => {
    expect(planRetailFreeShipping([express, { id: "x", price_set: null }])).toEqual([])
  })

  it("copies the store rules but not wholesale kind or free shipping rules to the free option", () => {
    const rules = [
      ...storeRules,
      { attribute: "wholesale_shipping_kind", operator: "nin", value: ["first_order"] },
    ]
    expect(planRetailFreeShipping([standard(undefined, rules)])[0].createFreeOption!.rules).toEqual([
      ...storeRules,
      { attribute: "free_shipping", operator: "eq", value: "true" },
    ])
  })

  it("adds only what is missing, and is a no-op on the end state", () => {
    const done = standard([price("usd", 5), price("cad", 7)], withRule)
    expect(planRetailFreeShipping([done, freeOption()])).toEqual([])

    const noOption = planRetailFreeShipping([done])[0]
    expect([noOption.removePriceIds, noOption.addStandardRule]).toEqual([[], null])
    expect(noOption.createFreeOption).not.toBeNull()

    const noRule = planRetailFreeShipping([standard([price("usd", 5)]), freeOption()])[0]
    expect(noRule.addStandardRule).not.toBeNull()
    expect(noRule.createFreeOption).toBeNull()
  })

  it("prices the free option in the currencies the standard option has", () => {
    const usdOnly = standard([price("usd", 5), price("usd", 0, [["item_total", "gte", "60"]])])
    expect(planRetailFreeShipping([usdOnly])[0].createFreeOption!.prices).toEqual([
      { currency_code: "usd", amount: 0 },
    ])
  })

  describe("with a standard option in each of two zones", () => {
    const second = (prices = [price("usd", 5), ...oldFree()], rules: unknown[] = storeRules): RetailOptionFacts => ({
      ...standard(prices, rules),
      id: "so_ground",
      service_zone_id: "sz_2",
      price_set: { id: "ps_ground", prices },
    })
    const freeIn = (zone: string): RetailOptionFacts => ({ ...freeOption(), id: `so_free_${zone}`, service_zone_id: zone })

    it("plans both, each with a free option in its own zone", () => {
      const plans = planRetailFreeShipping([standard(), second()])
      expect(plans.map((p) => p.standardOptionId)).toEqual(["so_standard", "so_ground"])
      expect(plans.map((p) => p.createFreeOption?.service_zone_id)).toEqual(["sz_1", "sz_2"])
      expect(plans.every((p) => p.removePriceIds.length === 2)).toBe(true)
    })

    it("finds an option that has only a retail free-over price and another code", () => {
      const plans = planRetailFreeShipping([standard(), second(undefined, storeRules)].map((o, i) =>
        i ? { ...o, type: { code: "ground" } } : o,
      ))
      expect(plans.map((p) => p.standardOptionId)).toEqual(["so_standard", "so_ground"])
    })

    it("on a rerun handles only the option that is not done", () => {
      const migrated = standard([price("usd", 5), price("cad", 7)], withRule)
      const plans = planRetailFreeShipping([migrated, freeIn("sz_1"), second()])
      expect(plans.map((p) => p.standardOptionId)).toEqual(["so_ground"])
      expect(plans[0].createFreeOption?.service_zone_id).toBe("sz_2")
    })

    it("plans nothing once both are migrated", () => {
      const done = (o: RetailOptionFacts) => ({ ...o, rules: withRule as RetailOptionFacts["rules"] })
      const clean = [price("usd", 5)]
      const a = done({ ...standard(clean) })
      const b = done({ ...second(clean) })
      expect(planRetailFreeShipping([a, b, freeIn("sz_1"), freeIn("sz_2")])).toEqual([])
    })
  })
})
