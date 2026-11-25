import {
  ORDER_TRANSACTION_METADATA_KEY,
  US_SALES_TAX_CONTEXT_KEY,
  US_SALES_TAX_IDENTIFIER,
  US_SALES_TAX_PROVIDER_ID,
  isUsSalesTaxEnabled,
} from "../constants"
import { isUsCountry, normalizeState } from "../address"

describe("constants", () => {
  it("derives the provider id the tax module registers", () => {
    expect(US_SALES_TAX_IDENTIFIER).toBe("us-sales-tax")
    expect(US_SALES_TAX_PROVIDER_ID).toBe(`tp_${US_SALES_TAX_IDENTIFIER}_main`)
    expect(US_SALES_TAX_CONTEXT_KEY).toBe("us_sales_tax")
    expect(ORDER_TRANSACTION_METADATA_KEY).toBe("us_sales_tax_transaction_id")
  })
})

describe("isUsSalesTaxEnabled", () => {
  it("is true only for the exact string true", () => {
    expect(isUsSalesTaxEnabled({ STRIPE_TAX_ENABLED: "true" })).toBe(true)
    expect(isUsSalesTaxEnabled({ STRIPE_TAX_ENABLED: "TRUE" })).toBe(false)
    expect(isUsSalesTaxEnabled({ STRIPE_TAX_ENABLED: "1" })).toBe(false)
    expect(isUsSalesTaxEnabled({ STRIPE_TAX_ENABLED: "" })).toBe(false)
    expect(isUsSalesTaxEnabled({})).toBe(false)
  })
})

describe("normalizeState", () => {
  it("takes the segment after the last dash and uppercases it", () => {
    expect(normalizeState("us-ca")).toBe("CA")
    expect(normalizeState("CA")).toBe("CA")
    expect(normalizeState("ca")).toBe("CA")
    expect(normalizeState(" US-ny ")).toBe("NY")
  })

  it("passes a full state name through uppercased", () => {
    expect(normalizeState("California")).toBe("CALIFORNIA")
  })

  it("returns an empty string when nothing usable is given", () => {
    expect(normalizeState(undefined)).toBe("")
    expect(normalizeState(null)).toBe("")
    expect(normalizeState("")).toBe("")
    expect(normalizeState("   ")).toBe("")
    expect(normalizeState("us-")).toBe("")
  })
})

describe("isUsCountry", () => {
  it("matches us in any case", () => {
    expect(isUsCountry("us")).toBe(true)
    expect(isUsCountry("US")).toBe(true)
    expect(isUsCountry("ca")).toBe(false)
    expect(isUsCountry(undefined)).toBe(false)
    expect(isUsCountry(null)).toBe(false)
  })
})
