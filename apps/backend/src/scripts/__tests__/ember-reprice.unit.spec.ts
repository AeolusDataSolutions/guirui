import {
  EMBER_CURRENT_PRICES,
  EMBER_PREVIOUS_PRICES,
  planBasePriceReprice,
  planPriceListReprice,
} from "../ember-reprice"

const row = (
  id: string,
  currency_code: string,
  amount: number,
  min_quantity: number | null = null,
  max_quantity: number | null = null,
  price_rules: unknown[] = [],
) => ({ id, currency_code, amount, min_quantity, max_quantity, price_rules })

const out = (
  id: string,
  currency_code: string,
  amount: number,
  min_quantity: number | null = null,
  max_quantity: number | null = null,
) => ({ id, currency_code, amount, min_quantity, max_quantity })

const { wholesale: prevW, base: prevB } = EMBER_PREVIOUS_PRICES
const { wholesale: curW, base: curB } = EMBER_CURRENT_PRICES

const oldLadder = () => [
  row("u1", "usd", 115, 1, 4), row("u5", "usd", 109, 5, 9), row("u10", "usd", 104, 10),
  row("c1", "cad", 160, 1, 4), row("c5", "cad", 152, 5, 9), row("c10", "cad", 144, 10),
]
const newLadder = () => [
  out("u1", "usd", 139, 1, 4), out("u5", "usd", 132, 5, 9), out("u10", "usd", 125, 10),
  out("c1", "cad", 195, 1, 4), out("c5", "cad", 185, 5, 9), out("c10", "cad", 176, 10),
]

describe("planPriceListReprice", () => {
  it("moves the old ladder to the new one in both currencies", () => {
    const { update, skipped } = planPriceListReprice(oldLadder(), prevW, curW)
    expect(skipped).toEqual([])
    expect(update).toEqual(newLadder())
  })

  it("treats a missing min quantity as the first tier", () => {
    const { update } = planPriceListReprice([row("u", "usd", 115)], prevW, curW)
    expect(update).toEqual([out("u", "usd", 139)])
  })

  it("does nothing when the prices are already new", () => {
    expect(planPriceListReprice(newLadder(), prevW, curW)).toEqual({ update: [], skipped: [] })
  })

  it("leaves a hand-edited row alone and reports it", () => {
    const rows = oldLadder().map((price) => (price.id === "u10" ? { ...price, amount: 100 } : price))
    const { update, skipped } = planPriceListReprice(rows, prevW, curW)
    expect(update.map(({ id }) => id)).not.toContain("u10")
    expect(update).toHaveLength(5)
    expect(skipped).toHaveLength(1)
    expect(skipped[0]).toContain("u10")
  })

  it("ignores rows with price rules and unknown tiers", () => {
    const rows = [row("r", "usd", 115, 1, 4, [{ id: "rule" }]), row("t", "usd", 100, 7)]
    expect(planPriceListReprice(rows, prevW, curW)).toEqual({ update: [], skipped: [] })
  })
})

describe("planBasePriceReprice", () => {
  it("moves the old base prices to the new ones", () => {
    const rows = [row("u", "usd", prevB.usd), row("c", "cad", prevB.cad)]
    expect(planBasePriceReprice(rows, prevB, curB)).toEqual({
      prices: [out("u", "usd", 278), out("c", "cad", 390)],
      changed: true,
      skipped: [],
    })
  })

  it("keeps restricted base rows with the same amount", () => {
    const rows = [
      row("u", "usd", 230),
      row("q", "usd", 230, 10),
      row("r", "cad", 320, null, null, [{ id: "rule" }]),
    ]
    const { prices, changed } = planBasePriceReprice(rows, prevB, curB)
    expect(changed).toBe(true)
    expect(prices).toEqual([out("u", "usd", 278), out("q", "usd", 230, 10), out("r", "cad", 320)])
  })

  it("reports no change when already new", () => {
    const rows = [row("u", "usd", 278), row("c", "cad", 390)]
    const { prices, changed, skipped } = planBasePriceReprice(rows, prevB, curB)
    expect(changed).toBe(false)
    expect(skipped).toEqual([])
    expect(prices).toEqual([out("u", "usd", 278), out("c", "cad", 390)])
  })

  it("leaves a hand-edited base price alone", () => {
    const { prices, changed, skipped } = planBasePriceReprice([row("u", "usd", 250)], prevB, curB)
    expect(changed).toBe(false)
    expect(prices[0].amount).toBe(250)
    expect(skipped).toHaveLength(1)
  })
})
