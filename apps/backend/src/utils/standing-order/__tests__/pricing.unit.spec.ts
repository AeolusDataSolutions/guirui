import type { PriceBreak } from "../../wholesale-price-breaks"
import { capAtTold, isEnabled, itemsTotal, percentOff, unitPrice } from "../pricing"

const breaks: PriceBreak[] = [
  { min_quantity: 1, max_quantity: 4, amount: 115 },
  { min_quantity: 5, max_quantity: 9, amount: 109 },
  { min_quantity: 10, max_quantity: null, amount: 104 },
]
const on = "2026-12-01"

describe("unitPrice", () => {
  it("uses the ladder price for the quantity", () => {
    expect(unitPrice({ breaks, quantity: 2, percentOff: 0, on })).toBe(115)
    expect(unitPrice({ breaks, quantity: 5, percentOff: 0, on })).toBe(109)
    expect(unitPrice({ breaks, quantity: 500, percentOff: 0, on })).toBe(104)
  })

  it("takes the percent off the list price", () => {
    expect(unitPrice({ breaks, quantity: 2, percentOff: 5, on })).toBe(109.25)
  })

  it("lets the best price win rather than stacking", () => {
    expect(unitPrice({ breaks, quantity: 10, percentOff: 5, on })).toBe(104)
  })

  it("rounds to whole cents", () => {
    const odd: PriceBreak[] = [{ min_quantity: 1, max_quantity: null, amount: 33.33 }]
    expect(unitPrice({ breaks: odd, quantity: 1, percentOff: 5, on })).toBe(31.66)
  })

  it("honors a held price until its date, inclusive, only when lower", () => {
    const held = (amount: number, until: string) => ({ amount, until })
    expect(unitPrice({ breaks, quantity: 2, percentOff: 0, held: held(110, on), on })).toBe(110)
    expect(unitPrice({ breaks, quantity: 2, percentOff: 0, held: held(120, on), on })).toBe(115)
    expect(unitPrice({ breaks, quantity: 2, percentOff: 0, held: held(110, "2026-01-01"), on })).toBe(115)
    expect(unitPrice({ breaks, quantity: 2, percentOff: 0, held: null, on })).toBe(115)
  })

  it("returns null without a covering break or a list price", () => {
    expect(unitPrice({ breaks: [], quantity: 2, percentOff: 0, on })).toBeNull()
    const gap: PriceBreak[] = [{ min_quantity: 5, max_quantity: null, amount: 109 }]
    expect(unitPrice({ breaks: gap, quantity: 7, percentOff: 0, on })).toBeNull()
    expect(unitPrice({ breaks, quantity: 0, percentOff: 0, on })).toBeNull()
  })
})

describe("itemsTotal", () => {
  it("sums in cents without float drift", () => {
    expect(itemsTotal([{ unit: 0.1, quantity: 3 }, { unit: 0.2, quantity: 1 }])).toBe(0.5)
    expect(itemsTotal([{ unit: 109.25, quantity: 2 }, { unit: 115, quantity: 1 }])).toBe(333.5)
    expect(itemsTotal([])).toBe(0)
  })
})

describe("percentOff", () => {
  it("reads a whole number from 1 to 10", () => {
    expect(percentOff({ STANDING_ORDERS_PERCENT_OFF: "5" })).toBe(5)
    expect(percentOff({ STANDING_ORDERS_PERCENT_OFF: "10" })).toBe(10)
  })

  it("falls back to zero for anything else", () => {
    for (const value of ["", "5.5", "-1", "abc", "11", "0", undefined]) {
      expect(percentOff({ STANDING_ORDERS_PERCENT_OFF: value })).toBe(0)
    }
    expect(percentOff({})).toBe(0)
  })
})

describe("isEnabled", () => {
  it("is on only for the word true", () => {
    expect(isEnabled({ STANDING_ORDERS_ENABLED: "true" })).toBe(true)
    expect(isEnabled({ STANDING_ORDERS_ENABLED: "1" })).toBe(false)
    expect(isEnabled({ STANDING_ORDERS_ENABLED: "TRUE" })).toBe(false)
    expect(isEnabled({})).toBe(false)
  })
})

describe("capAtTold", () => {
  const told = [
    { variant_id: "v1", quantity: 5, unit: 60 },
    { variant_id: "v2", quantity: 2, unit: 10 },
  ]

  it("never prices a told line above its told unit", () => {
    expect(
      capAtTold(
        [
          { variant_id: "v1", quantity: 5, unit: 73.17 },
          { variant_id: "v2", quantity: 2, unit: 9.5 },
        ],
        told,
      ),
    ).toEqual([
      { variant_id: "v1", quantity: 5, unit: 60 },
      { variant_id: "v2", quantity: 2, unit: 9.5 },
    ])
  })

  it("leaves lines that were not told as they are", () => {
    expect(capAtTold([{ variant_id: "v3", quantity: 1, unit: 5 }], told)).toEqual([
      { variant_id: "v3", quantity: 1, unit: 5 },
    ])
  })
})
