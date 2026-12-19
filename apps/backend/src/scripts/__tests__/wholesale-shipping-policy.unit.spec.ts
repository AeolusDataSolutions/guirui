import {
  ALL_WHOLESALE_KINDS,
  WHOLESALE_CARRIER_OPTIONS,
} from "../../utils/wholesale-shipping"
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
const express = (rules: unknown[] = storeRules): ShippingOptionFacts => ({
  id: "so_express",
  service_zone_id: "sz_1",
  type: { code: "express" },
  rules: rules as ShippingOptionFacts["rules"],
  price_set: { id: "ps_express", prices: [price("usd", 15), price("cad", 20)] },
})

const freeOption = (): ShippingOptionFacts => ({
  id: "so_free",
  service_zone_id: "sz_1",
  type: { code: "free" },
  price_set: { id: "ps_free", prices: [price("usd", 0), price("cad", 0)] },
})

const carrierRules = (country: "us" | "ca") => [
  ...storeRules,
  { id: `r_${country}_kind`, attribute: "wholesale_shipping_kind", operator: "in", value: ["sample_only", "standard"] },
  { id: `r_${country}_country`, attribute: "wholesale_shipping_country", operator: "eq", value: country },
]

const usCarrier = (prices: Row[] = []): ShippingOptionFacts => ({
  id: "so_us_carrier",
  name: WHOLESALE_CARRIER_OPTIONS.us.name,
  service_zone_id: "sz_1",
  type: { code: WHOLESALE_CARRIER_OPTIONS.us.type.code },
  rules: carrierRules("us"),
  price_set: { id: "ps_us_carrier", prices },
})

const caCarrier = (prices: Row[] = []): ShippingOptionFacts => ({
  id: "so_ca_carrier",
  name: WHOLESALE_CARRIER_OPTIONS.ca.name,
  service_zone_id: "sz_1",
  type: { code: WHOLESALE_CARRIER_OPTIONS.ca.type.code },
  rules: carrierRules("ca"),
  price_set: { id: "ps_ca_carrier", prices },
})

const withAllWholesaleExcluded = [
  ...storeRules,
  { id: "r_all", attribute: "wholesale_shipping_kind", operator: "nin", value: [...ALL_WHOLESALE_KINDS] },
]

const tierRows = (currency: "usd" | "cad") =>
  wholesalePrices(currency, CHANNEL).map(({ amount, rules }) =>
    price(
      currency,
      amount,
      Object.entries(rules).flatMap(([attribute, value]) =>
        typeof value === "string"
          ? [[attribute, "eq", value] as [string, string, string]]
          : value.map((r) => [attribute, r.operator, String(r.value)] as [string, string, string]),
      ),
    ),
  )

describe("wholesalePrices", () => {
  it("prices every item total once, per currency", () => {
    expect(
      wholesalePrices("cad", CHANNEL).map(({ amount, rules }) => [amount, rules.item_total]),
    ).toEqual([
      [15.95, [{ operator: "lte", value: 0 }]],
      [15.95, [{ operator: "gt", value: 0 }, { operator: "lt", value: 350 }]],
      [0, [{ operator: "gte", value: 350 }]],
    ])
    expect(
      wholesalePrices("usd", CHANNEL).map(({ amount, rules }) => [amount, rules.item_total]),
    ).toEqual([
      [13.65, [{ operator: "lte", value: 0 }]],
      [13.65, [{ operator: "gt", value: 0 }, { operator: "lt", value: 250 }]],
      [0, [{ operator: "gte", value: 250 }]],
    ])
  })
})

describe("planWholesaleShipping", () => {
  it("hides retail standard & express from wholesale, creates free option, and creates US & CA carrier options", () => {
    const plan = planWholesaleShipping([standard(retail()), express()], CHANNEL)!
    expect(plan.standardOptionId).toBe("so_standard")
    expect(plan.priceAdjustments).toEqual([])
    expect(plan.removeRuleIds).toEqual([])
    expect(plan.addRules).toEqual([
      {
        attribute: "wholesale_shipping_kind",
        operator: "nin",
        value: [...ALL_WHOLESALE_KINDS],
        shipping_option_id: "so_standard",
      },
      {
        attribute: "wholesale_shipping_kind",
        operator: "nin",
        value: [...ALL_WHOLESALE_KINDS],
        shipping_option_id: "so_express",
      },
    ])
    expect(plan.createFree).toMatchObject({
      name: "Free Shipping",
      type: { code: "free" },
    })
    expect(plan.createCarrierOptions.map((c) => [c.name, c.prices[0]])).toEqual([
      ["Standard Ground Shipping", { currency_code: "usd", amount: 13.65 }],
      ["Standard Ground Shipping", { currency_code: "cad", amount: 15.95 }],
    ])
  })

  it("cleans old wholesale prices off retail standard and replaces partial nin rule", () => {
    const oldTier = price("usd", 15, [
      ["sales_channel_id", "eq", CHANNEL],
      ["item_total", "gt", "0"],
      ["item_total", "lt", "250"],
    ])
    const partialRule = {
      id: "rule_old_nin",
      attribute: "wholesale_shipping_kind",
      operator: "nin",
      value: ["first_order", "standing_order"],
    }
    const plan = planWholesaleShipping(
      [standard([...retail(), oldTier], [...storeRules, partialRule]), express()],
      CHANNEL,
    )!
    expect(plan.priceAdjustments).toEqual([
      { priceSetId: "ps_standard", remove: [oldTier.id], add: [] },
    ])
    expect(plan.removeRuleIds).toEqual(["rule_old_nin"])
    expect(plan.addRules).toHaveLength(2)
  })

  it("rewrites drifted carrier policy prices and is a no-op once converged", () => {
    const cleanStd = standard(retail(), withAllWholesaleExcluded)
    const cleanExp = express(withAllWholesaleExcluded)
    const cleanUs = usCarrier([price("usd", 13.65), ...tierRows("usd")])
    const cleanCa = caCarrier([price("cad", 15.95), ...tierRows("cad")])

    expect(
      planWholesaleShipping([cleanStd, cleanExp, freeOption(), cleanUs, cleanCa], CHANNEL),
    ).toBeNull()

    const driftedUs = usCarrier([
      price("usd", 13.65),
      ...tierRows("usd").map((p) => (p.amount === 13.65 ? { ...p, amount: 15 } : p)),
    ])
    const plan = planWholesaleShipping(
      [cleanStd, cleanExp, freeOption(), driftedUs, cleanCa],
      CHANNEL,
    )!
    expect(plan.priceAdjustments).toHaveLength(1)
    expect(plan.priceAdjustments[0].priceSetId).toBe("ps_us_carrier")
    expect(plan.priceAdjustments[0].remove).toHaveLength(2)
    expect(plan.priceAdjustments[0].add).toHaveLength(2)
  })

  // Retail's free price moved to its own option, so retail standard no longer
  // has one. The plan then took the USPS option for it (LEON-510).
  it("never takes a carrier option for retail standard", () => {
    const flatStd = standard([price("usd", 5), price("cad", 7)], withAllWholesaleExcluded)
    const cleanExp = express(withAllWholesaleExcluded)
    const cleanUs = usCarrier([price("usd", 13.65), ...tierRows("usd")])
    const cleanCa = caCarrier([price("cad", 15.95), ...tierRows("cad")])

    expect(
      planWholesaleShipping([cleanUs, cleanCa, freeOption(), cleanExp, flatStd], CHANNEL),
    ).toBeNull()
  })

  it("repairs a carrier option that was hidden and lost its wholesale prices", () => {
    const flatStd = standard([price("usd", 5), price("cad", 7)], withAllWholesaleExcluded)
    const brokenUs = { ...usCarrier([price("usd", 13.65)]), rules: withAllWholesaleExcluded }
    const cleanCa = caCarrier([price("cad", 15.95), ...tierRows("cad")])
    const plan = planWholesaleShipping(
      [brokenUs, cleanCa, freeOption(), express(withAllWholesaleExcluded), flatStd],
      CHANNEL,
    )!

    expect(plan.standardOptionId).toBe("so_standard")
    expect(plan.priceAdjustments).toEqual([
      { priceSetId: "ps_us_carrier", remove: [], add: wholesalePrices("usd", CHANNEL) },
    ])
    expect(plan.removeRuleIds).toEqual(["r_all"])
    expect(plan.addRules).toEqual([
      {
        attribute: "wholesale_shipping_kind",
        operator: "in",
        value: ["sample_only", "standard"],
        shipping_option_id: "so_us_carrier",
      },
    ])
    expect(plan.createCarrierOptions).toEqual([])
  })

  it("creates only the US carrier when the option only has USD", () => {
    const usdOnly = standard([price("usd", 5)])
    const plan = planWholesaleShipping([usdOnly], CHANNEL)!
    expect(plan.createCarrierOptions.map((c) => c.name)).toEqual([
      "Standard Ground Shipping",
    ])
  })

  it("does nothing without a standard option", () => {
    const returns: ShippingOptionFacts = { id: "so_return", price_set: { id: "ps2", prices: [price("usd", 0)] } }
    expect(planWholesaleShipping([express(), returns, { id: "so", price_set: null }], CHANNEL)).toBeNull()
  })
})

describe("planSampleDescription", () => {
  const oldFree = "Taste every tea.\n\nOne free box per business, with free shipping. For staff to taste. Not for resale."
  const oldPay = "Taste every tea.\n\nOne free box per business; you pay shipping. For staff to taste. Not for resale."
  const current = "Taste every tea.\n\nOne free box per business. For staff to taste. Not for resale."

  it("drops legacy shipping qualifiers from the sample box description", () => {
    expect(planSampleDescription(oldFree)).toBe(current)
    expect(planSampleDescription(oldPay)).toBe(current)
  })

  it("leaves a current or hand-edited description alone", () => {
    expect(planSampleDescription(current)).toBeNull()
    expect(planSampleDescription("Custom text")).toBeNull()
    expect(planSampleDescription(null)).toBeNull()
  })
})
