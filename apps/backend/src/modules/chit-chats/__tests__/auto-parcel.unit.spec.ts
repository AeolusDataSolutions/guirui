import { buildAutoParcel, OUTER_BOX_WEIGHT_G, type AutoParcelItem } from "../auto-parcel"
import { cheapestRate } from "../auto-label"

const none = { weight_g: null, length_cm: null, width_cm: null, height_cm: null }
const item = (over: Partial<AutoParcelItem> = {}): AutoParcelItem => ({
  title: "Grove",
  quantity: 1,
  variant: { weight_g: 100, length_cm: 10, width_cm: 8, height_cm: 5 },
  product: none,
  ...over,
})

describe("buildAutoParcel", () => {
  it("adds the outer box to one item", () => {
    expect(buildAutoParcel([item()])).toEqual({
      ok: true,
      parcel: { package_type: "parcel", weight_g: 100 + OUTER_BOX_WEIGHT_G, length_cm: 10, width_cm: 8, height_cm: 5 },
    })
  })

  it("sums weight, takes the largest length and width, and stacks heights by quantity", () => {
    const result = buildAutoParcel([
      item({ quantity: 3 }),
      item({ title: "Whisk", quantity: 2, variant: { weight_g: 50, length_cm: 12, width_cm: 6, height_cm: 4 } }),
    ])
    expect(result).toEqual({
      ok: true,
      parcel: {
        package_type: "parcel",
        weight_g: 300 + 100 + 100,
        length_cm: 12,
        width_cm: 8,
        height_cm: 15 + 8,
      },
    })
  })

  it("falls back to the product for each missing variant measure", () => {
    const result = buildAutoParcel([
      item({
        variant: { weight_g: 90, length_cm: null, width_cm: null, height_cm: 0 },
        product: { weight_g: 999, length_cm: 20, width_cm: 15, height_cm: 7 },
      }),
    ])
    expect(result).toEqual({
      ok: true,
      parcel: { package_type: "parcel", weight_g: 190, length_cm: 20, width_cm: 15, height_cm: 7 },
    })
  })

  it("names the product and the missing measures when data is missing", () => {
    const result = buildAutoParcel([
      item(),
      item({ title: "Chasen", variant: { ...none, weight_g: 40 } }),
    ])
    expect(result.ok).toBe(false)
    expect(!result.ok && result.error).toMatch(/Chasen has no length, width, height/)
  })

  it("refuses an empty list", () => {
    expect(buildAutoParcel([]).ok).toBe(false)
  })
})

describe("cheapestRate", () => {
  const rate = (postage_type: string, amount_cad: string) => ({
    postage_type, description: postage_type, delivery_time: "", tracking: "", amount_cad, tariff_cad: null,
  })

  it("picks the lowest numeric amount, not the lowest string", () => {
    expect(cheapestRate([rate("a", "12.50"), rate("b", "9.10"), rate("c", "100.00")])?.postage_type).toBe("b")
  })

  it("keeps the first of equal amounts and skips non-numbers", () => {
    expect(cheapestRate([rate("a", "n/a"), rate("b", "5.0"), rate("c", "5.00")])?.postage_type).toBe("b")
  })

  it("is undefined with no usable rate", () => {
    expect(cheapestRate([])).toBeUndefined()
    expect(cheapestRate([rate("a", "x")])).toBeUndefined()
  })
})
