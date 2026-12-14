import { renewalPrice } from "../started-group"

describe("renewalPrice", () => {
  it("takes the percentage discount off the refill's catalog price", () => {
    expect(renewalPrice(25, { discount_type: "percentage", discount_value: 10 })).toBe(22.5)
  })
  it("caps a fixed discount at the price", () => {
    expect(renewalPrice(25, { discount_type: "fixed", discount_value: 5 })).toBe(20)
    expect(renewalPrice(25, { discount_type: "fixed", discount_value: 40 })).toBe(0)
  })
  it("keeps the catalog price without a discount", () => {
    expect(renewalPrice(25, null)).toBe(25)
  })
  it("omits an unknown price", () => {
    expect(renewalPrice(undefined, { discount_type: "percentage", discount_value: 10 })).toBeNull()
  })
})
