import { breakQuantities, toPriceBreaks } from "../wholesale-price-breaks"

describe("breakQuantities", () => {
  it("checks the quantity after the last step's maximum", () => {
    expect(breakQuantities([{ min_quantity: 5, max_quantity: 24 }])).toEqual([1, 5, 25])
  })

  it("starts at one and orders distinct minimums", () => {
    expect(
      breakQuantities([
        { min_quantity: 10 },
        { min_quantity: "5", max_quantity: 9 },
        { min_quantity: null, max_quantity: 4 },
      ]),
    ).toEqual([1, 5, 10])
    expect(breakQuantities([])).toEqual([1])
  })

  it("ignores values that are not a quantity", () => {
    expect(breakQuantities([{ min_quantity: 0 }, { min_quantity: "x" }])).toEqual([1])
  })
})

describe("toPriceBreaks", () => {
  it("builds steps with an open last step", () => {
    expect(
      toPriceBreaks([
        { quantity: 1, amount: 115 },
        { quantity: 5, amount: 109 },
        { quantity: 10, amount: 104 },
      ]),
    ).toEqual([
      { min_quantity: 1, max_quantity: 4, amount: 115 },
      { min_quantity: 5, max_quantity: 9, amount: 109 },
      { min_quantity: 10, max_quantity: null, amount: 104 },
    ])
  })

  it("merges steps that cost the same", () => {
    expect(
      toPriceBreaks([
        { quantity: 1, amount: 115 },
        { quantity: 5, amount: 115 },
      ]),
    ).toEqual([{ min_quantity: 1, max_quantity: null, amount: 115 }])
  })

  it("ends at the first quantity without a price", () => {
    expect(
      toPriceBreaks([
        { quantity: 1, amount: 115 },
        { quantity: 5, amount: null },
      ]),
    ).toEqual([{ min_quantity: 1, max_quantity: 4, amount: 115 }])
  })

  it("has no steps without a price for one unit", () => {
    expect(toPriceBreaks([{ quantity: 1, amount: null }, { quantity: 5, amount: 9 }])).toEqual([])
    expect(toPriceBreaks([])).toEqual([])
  })
})
