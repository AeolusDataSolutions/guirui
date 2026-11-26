import {
  ORDER_REVERSALS_METADATA_KEY,
  ORDER_TRANSACTION_METADATA_KEY,
  US_SALES_TAX_CONTEXT_KEY,
  US_SALES_TAX_IDENTIFIER,
  US_SALES_TAX_METADATA_PREFIX,
  US_SALES_TAX_PROVIDER_ID,
  isUsSalesTaxEnabled,
} from "../constants"

describe("constants", () => {
  it("derives the provider id the tax module registers", () => {
    expect(US_SALES_TAX_IDENTIFIER).toBe("us-sales-tax")
    expect(US_SALES_TAX_PROVIDER_ID).toBe(`tp_${US_SALES_TAX_IDENTIFIER}_main`)
    expect(US_SALES_TAX_CONTEXT_KEY).toBe("us_sales_tax")
    expect(ORDER_TRANSACTION_METADATA_KEY).toBe("us_sales_tax_transaction_id")
  })
})

describe("reserved metadata prefix", () => {
  it("covers every order metadata key this module writes", () => {
    expect(US_SALES_TAX_METADATA_PREFIX).toBe("us_sales_tax_")
    expect(ORDER_TRANSACTION_METADATA_KEY.startsWith(US_SALES_TAX_METADATA_PREFIX)).toBe(true)
    expect(ORDER_REVERSALS_METADATA_KEY.startsWith(US_SALES_TAX_METADATA_PREFIX)).toBe(true)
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
