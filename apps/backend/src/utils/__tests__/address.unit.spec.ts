import { formatSubdivisionCode } from "../address"

describe("formatSubdivisionCode", () => {
  it("strips ISO 3166-2 country prefixes and uppercases subdivision codes", () => {
    expect(formatSubdivisionCode("ca-bc")).toBe("BC")
    expect(formatSubdivisionCode("CA-ON")).toBe("ON")
    expect(formatSubdivisionCode("us-ca")).toBe("CA")
    expect(formatSubdivisionCode("  ca-qc  ")).toBe("QC")
  })

  it("uppercases plain 2-3 letter postal codes", () => {
    expect(formatSubdivisionCode("bc")).toBe("BC")
    expect(formatSubdivisionCode("or")).toBe("OR")
    expect(formatSubdivisionCode("NY")).toBe("NY")
  })

  it("preserves full province or state names", () => {
    expect(formatSubdivisionCode("British Columbia")).toBe("British Columbia")
    expect(formatSubdivisionCode("Ontario")).toBe("Ontario")
  })

  it("returns empty string for blank or missing values", () => {
    expect(formatSubdivisionCode("")).toBe("")
    expect(formatSubdivisionCode("   ")).toBe("")
    expect(formatSubdivisionCode(null)).toBe("")
    expect(formatSubdivisionCode(undefined)).toBe("")
  })
})
