import {
  FREE_SHIPPING_ATTRIBUTE,
  FREE_SHIPPING_ELIGIBLE,
  FREE_SHIPPING_THRESHOLD,
  FREE_STANDARD_OPTION,
  freeShippingBasis,
  isFreeShippingEligible,
  retailShippingContext,
} from "../retail-free-shipping"

describe("freeShippingBasis", () => {
  it("is the item total without tax", () => {
    expect(freeShippingBasis({ item_total: 66.3, item_tax_total: 6.3 })).toBe(60)
  })

  it("rounds to cents so float drift cannot cross the threshold", () => {
    // Subtracting floats can land a hair under the line; cents don't.
    expect(freeShippingBasis({ item_total: 60.3, item_tax_total: 0.3 })).toBe(60)
  })

  it("reads numeric strings and treats missing tax as none", () => {
    expect(freeShippingBasis({ item_total: "75", item_tax_total: undefined })).toBe(75)
  })

  it("is never below zero, and zero for bad input", () => {
    expect(freeShippingBasis({ item_total: 5, item_tax_total: 9 })).toBe(0)
    expect(freeShippingBasis({ item_total: Number.NaN, item_tax_total: 0 })).toBe(0)
    expect(freeShippingBasis({ item_total: undefined, item_tax_total: 0 })).toBe(0)
  })
})

describe("isFreeShippingEligible", () => {
  it("compares the basis with the threshold of the currency", () => {
    expect(isFreeShippingEligible({ currency_code: "usd", item_total: 60, item_tax_total: 0 })).toBe(true)
    expect(isFreeShippingEligible({ currency_code: "usd", item_total: 59.99, item_tax_total: 0 })).toBe(false)
    expect(isFreeShippingEligible({ currency_code: "cad", item_total: 79.99, item_tax_total: 0 })).toBe(false)
    expect(isFreeShippingEligible({ currency_code: "cad", item_total: 80, item_tax_total: 0 })).toBe(true)
  })

  it("leaves tax out: 60 with 5 tax in it is not enough", () => {
    expect(isFreeShippingEligible({ currency_code: "usd", item_total: 60, item_tax_total: 5 })).toBe(false)
  })

  it("ignores the case of the currency and refuses unknown ones", () => {
    expect(isFreeShippingEligible({ currency_code: "USD", item_total: 100, item_tax_total: 0 })).toBe(true)
    expect(isFreeShippingEligible({ currency_code: "eur", item_total: 1000, item_tax_total: 0 })).toBe(false)
    expect(isFreeShippingEligible({ currency_code: undefined, item_total: 1000, item_tax_total: 0 })).toBe(false)
  })
})

describe("retailShippingContext", () => {
  it("sets the attribute for an eligible cart", () => {
    expect(
      retailShippingContext({ currency_code: "usd", item_total: 70, item_tax_total: 0 }),
    ).toEqual({ [FREE_SHIPPING_ATTRIBUTE]: FREE_SHIPPING_ELIGIBLE })
  })

  it("sets nothing otherwise, so the standard option stays", () => {
    expect(retailShippingContext({ currency_code: "usd", item_total: 20, item_tax_total: 0 })).toBeUndefined()
    expect(retailShippingContext(undefined)).toBeUndefined()
  })
})

describe("constants", () => {
  it("keeps the thresholds and describes them in the option", () => {
    expect(FREE_SHIPPING_THRESHOLD).toEqual({ usd: 60, cad: 80 })
    expect(FREE_STANDARD_OPTION).toMatchObject({
      name: "Free Standard Shipping",
      type: {
        label: "Free standard",
        code: "free-standard",
        description: "Orders of $60 USD / $80 CAD or more, after discounts and before tax.",
      },
    })
  })
})
