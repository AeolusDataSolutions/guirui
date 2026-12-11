import { describe, expect, it } from "vitest"
import { formatOrderNumber } from "./order-number"

describe("formatOrderNumber", () => {
  it("shows the public order code", () => {
    expect(formatOrderNumber({ display_id: 9, order_code: { code: "GR-7K3M9Q" } })).toBe("GR-7K3M9Q")
  })

  it("falls back to #display_id when the order has no code", () => {
    expect(formatOrderNumber({ display_id: 9 })).toBe("#9")
    expect(formatOrderNumber({ display_id: 10, order_code: null })).toBe("#10")
    expect(formatOrderNumber({ display_id: 11, order_code: { code: "" } })).toBe("#11")
  })

  it("accepts a bare code string from the guest views", () => {
    expect(formatOrderNumber({ order_code: "GR-7K3M9Q" })).toBe("GR-7K3M9Q")
  })

  it("is an empty string when nothing is known", () => {
    expect(formatOrderNumber({})).toBe("")
    expect(formatOrderNumber({ display_id: null, order_code: null })).toBe("")
  })
})
