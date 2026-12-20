import {
  formatCustomsValue,
  nextMetadata,
  readCustomsValue,
  toCustomsForm,
  toCustomsValue,
  validateCustomsForm,
} from "../customs-value"

describe("customs value", () => {
  it("reads only positive numbers", () => {
    expect(readCustomsValue({ customs_value: { usd: 5, cad: "7" } })).toEqual({ usd: 5, cad: 7 })
    expect(readCustomsValue({ customs_value: { usd: 0, cad: "x" } })).toEqual({})
    expect(readCustomsValue({ customs_value: "" })).toEqual({})
    expect(readCustomsValue(null)).toEqual({})
  })

  it("round-trips through the form", () => {
    expect(toCustomsForm({ usd: 5 })).toEqual({ usd: "5", cad: "" })
    expect(toCustomsValue({ usd: " 5.5 ", cad: "7" })).toEqual({ usd: 5.5, cad: 7 })
    expect(toCustomsValue({ usd: "", cad: " " })).toBeNull()
  })

  it("validates amounts", () => {
    expect(validateCustomsForm({ usd: "5", cad: "" })).toEqual({})
    expect(validateCustomsForm({ usd: "0", cad: "1.234" })).toEqual({
      usd: expect.stringContaining("US$"),
      cad: expect.stringContaining("CA$"),
    })
    expect(validateCustomsForm({ usd: "-1", cad: "abc" })).toMatchObject({
      usd: expect.any(String),
      cad: expect.any(String),
    })
    expect(validateCustomsForm({ usd: "1000000", cad: "" }).usd).toBeDefined()
  })

  it("keeps other metadata and clears with an empty string", () => {
    expect(nextMetadata({ hs: "x", customs_value: { usd: 1 } }, { usd: 5 })).toEqual({
      hs: "x",
      customs_value: { usd: 5 },
    })
    expect(nextMetadata({ hs: "x" }, null)).toEqual({ hs: "x", customs_value: "" })
    expect(nextMetadata(null, null)).toEqual({ customs_value: "" })
  })

  it("formats for display", () => {
    expect(formatCustomsValue({ usd: 5, cad: 7 })).toBe("US$5.00 / CA$7.00")
    expect(formatCustomsValue({})).toBe("Not set")
  })
})
