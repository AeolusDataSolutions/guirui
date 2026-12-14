import { CANADA_RETAIL_REPRICES, planCadReprice } from "../canada-retail-prices"

const price = (id: string, currency_code: string, amount: unknown, extra: Record<string, unknown> = {}) => ({
  id, currency_code, amount, ...extra,
})

describe("CANADA_RETAIL_REPRICES", () => {
  it("lists the approved changes", () => {
    expect(Object.fromEntries(CANADA_RETAIL_REPRICES)).toEqual({
      "GR-CM-T30": { from: 52, to: 45 },
      "GR-CM-R30": { from: 39, to: 35 },
      "GR-SET-RP": { from: 109, to: 99 },
    })
  })
})

describe("planCadReprice", () => {
  const change = { from: 52, to: 45 }

  it("moves the CAD base price and returns the others unchanged, dropping price-list prices", () => {
    expect(planCadReprice([
      price("usd", "usd", 38),
      price("cad", "cad", "52"),
      price("cad_10", "cad", 52, { min_quantity: 10 }),
      price("listed", "cad", 52, { price_list: { id: "plist_1" } }),
    ], change)).toEqual([
      { id: "usd", currency_code: "usd", amount: 38, min_quantity: undefined, max_quantity: undefined },
      { id: "cad", currency_code: "cad", amount: 45, min_quantity: undefined, max_quantity: undefined },
      { id: "cad_10", currency_code: "cad", amount: 52, min_quantity: 10, max_quantity: undefined },
    ])
  })

  it("leaves a CAD price an admin has changed alone", () => {
    expect(planCadReprice([price("usd", "usd", 38), price("cad", "cad", 48)], change)).toBeNull()
  })

  it("does nothing once the price is already the new one", () => {
    expect(planCadReprice([price("cad", "cad", 45)], change)).toBeNull()
  })

  it("ignores a USD price at the old CAD amount and CAD tier or rule prices", () => {
    expect(planCadReprice([
      price("usd", "usd", 52),
      price("tier", "cad", 52, { min_quantity: 5 }),
      price("ruled", "cad", 52, { price_rules: [{ id: "r" }] }),
    ], change)).toBeNull()
  })
})
