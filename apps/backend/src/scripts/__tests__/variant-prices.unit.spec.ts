import { planBasePrices } from "../variant-prices"

const price = (
  id: string,
  currency_code: string,
  amount: number,
  extra: Record<string, unknown> = {},
) => ({ id, currency_code, amount, ...extra })

describe("planBasePrices", () => {
  it("changes the base prices and passes every other price back unchanged", () => {
    expect(planBasePrices([
      price("usd", "usd", 32),
      price("cad", "cad", 44),
      price("cad_10", "cad", 40, { min_quantity: 10 }),
      price("ruled", "usd", 30, { price_rules: [{ id: "rule" }] }),
      price("listed", "usd", 20, { price_list: { id: "plist" } }),
    ], { usd: 38, cad: 52 })).toEqual([
      { id: "usd", currency_code: "usd", amount: 38, min_quantity: undefined, max_quantity: undefined },
      { id: "cad", currency_code: "cad", amount: 52, min_quantity: undefined, max_quantity: undefined },
      { id: "cad_10", currency_code: "cad", amount: 40, min_quantity: 10, max_quantity: undefined },
      { id: "ruled", currency_code: "usd", amount: 30, min_quantity: undefined, max_quantity: undefined },
    ])
  })

  it("plans nothing when the base prices already match", () => {
    expect(planBasePrices([
      price("usd", "usd", 38),
      price("cad", "cad", 52),
    ], { usd: 38, cad: 52 })).toBeNull()
  })

  it("reads amounts stored as strings", () => {
    expect(planBasePrices([
      { id: "usd", currency_code: "usd", amount: "38" },
      { id: "cad", currency_code: "cad", amount: "52" },
    ], { usd: 38, cad: 52 })).toBeNull()
  })

  it("adds a missing currency", () => {
    expect(planBasePrices([price("usd", "usd", 38)], { usd: 38, cad: 52 })).toEqual([
      { id: "usd", currency_code: "usd", amount: 38, min_quantity: undefined, max_quantity: undefined },
      { currency_code: "cad", amount: 52 },
    ])
  })
})
