import { BigNumber } from "@medusajs/framework/utils"
import { buildTaxContext } from "../context"
import { US_SALES_TAX_CONTEXT_KEY } from "../constants"
import { DEFAULT } from "../tax-codes"

describe("buildTaxContext", () => {
  it("returns lines under the us_sales_tax key", () => {
    const context = buildTaxContext([
      {
        id: "cali_1",
        product_handle: "01-mist-matcha",
        product_type: "Tea",
        quantity: 2,
        unit_price: 24,
        is_giftcard: false,
      },
    ])

    expect(US_SALES_TAX_CONTEXT_KEY).toBe("us_sales_tax")
    expect(context).toEqual({
      us_sales_tax: {
        lines: [
          { id: "cali_1", quantity: 2, unit_price: 24, tax_code: "txcd_41050008" },
        ],
      },
    })
  })

  it("filters gift cards", () => {
    const context = buildTaxContext([
      { id: "cali_1", product_handle: "01-mist-matcha", quantity: 1, unit_price: 24 },
      { id: "cali_gift", product_handle: "gift-card", quantity: 1, unit_price: 50, is_giftcard: true },
    ])

    expect(context[US_SALES_TAX_CONTEXT_KEY].lines.map((line) => line.id)).toEqual([
      "cali_1",
    ])
  })

  it("resolves a tax code per item from its handle", () => {
    const context = buildTaxContext([
      { id: "a", product_handle: "fanjingshan-flight", quantity: 1, unit_price: 58 },
      { id: "b", product_handle: "ritual-starter", quantity: 1, unit_price: 70 },
      { id: "c", product_handle: "whisk-and-bowl-set", quantity: 1, unit_price: 40 },
      { id: "d", product_handle: null, quantity: 1, unit_price: 5 },
    ])

    expect(context[US_SALES_TAX_CONTEXT_KEY].lines.map((line) => line.tax_code)).toEqual([
      "txcd_41050008",
      "txcd_40050006",
      "txcd_99999999",
      DEFAULT,
    ])
  })

  it("converts string and BigNumber unit prices to numbers", () => {
    const context = buildTaxContext([
      { id: "a", product_handle: "x", quantity: 1, unit_price: "14.99" },
      { id: "b", product_handle: "x", quantity: 1, unit_price: new BigNumber(19.5) },
      { id: "c", product_handle: "x", quantity: 1, unit_price: { value: "7.25", precision: 20 } },
    ])

    expect(context[US_SALES_TAX_CONTEXT_KEY].lines.map((line) => line.unit_price)).toEqual([
      14.99,
      19.5,
      7.25,
    ])
  })

  it("returns an empty line list for no items and does not mutate its input", () => {
    expect(buildTaxContext([])).toEqual({ us_sales_tax: { lines: [] } })

    const items = [{ id: "a", product_handle: "x", quantity: 1, unit_price: "14.99" }]
    const snapshot = JSON.parse(JSON.stringify(items))
    buildTaxContext(items)
    expect(items).toEqual(snapshot)
  })
})
