import { formatOrderNumber } from "../utils/format"

describe("formatOrderNumber", () => {
  it("prefers the public code", () => {
    expect(formatOrderNumber({ display_id: 9, order_code: { code: "GR-7K3M9Q" } })).toBe("GR-7K3M9Q")
  })
  it("falls back to #display_id", () => {
    expect(formatOrderNumber({ display_id: 9, order_code: null })).toBe("#9")
    expect(formatOrderNumber({ display_id: "10" })).toBe("#10")
    expect(formatOrderNumber({ display_id: 9, order_code: { code: " " } })).toBe("#9")
  })
  it("is undefined when nothing is known", () => {
    expect(formatOrderNumber({})).toBeUndefined()
    expect(formatOrderNumber({ display_id: null, order_code: { code: null } })).toBeUndefined()
  })
})
