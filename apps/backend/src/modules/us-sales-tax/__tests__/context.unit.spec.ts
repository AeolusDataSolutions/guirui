import { BigNumber } from "@medusajs/framework/utils"
import { buildTaxContext, contextFromCart, contextFromOrder } from "../context"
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

describe("contextFromCart", () => {
  const cart = {
    items: [
      { id: "a", product_handle: "01-mist-matcha", product_type: "Tea", quantity: 2, unit_price: 24, is_giftcard: false },
      { id: "b", product_handle: "whisk-and-bowl-set", quantity: 1, unit_price: 40, is_giftcard: false },
      { id: "g", product_handle: "gift-card", quantity: 1, unit_price: 50, is_giftcard: true },
    ],
  }

  it("covers every cart item, so the provider can find any changed item or price them all", () => {
    expect(contextFromCart(cart)[US_SALES_TAX_CONTEXT_KEY].lines).toEqual([
      { id: "a", quantity: 2, unit_price: 24, tax_code: "txcd_41050008" },
      { id: "b", quantity: 1, unit_price: 40, tax_code: "txcd_99999999" },
    ])
  })

  it("gives an empty context for a missing or empty cart", () => {
    for (const empty of [null, undefined, {}, { items: null }, { items: [] }]) {
      expect(contextFromCart(empty)).toEqual({ [US_SALES_TAX_CONTEXT_KEY]: { lines: [] } })
    }
  })
})

describe("contextFromOrder", () => {
  const item = (id: string, handle: string) => ({
    id,
    product_handle: handle,
    quantity: 1,
    unit_price: 10,
  })

  it("uses the order's items when the whole order was fetched", () => {
    const context = contextFromOrder({
      order: { items: [item("a", "01-mist-matcha"), item("b", "whisk-and-bowl-set")] },
      items: [item("a", "01-mist-matcha")],
    })
    expect(context[US_SALES_TAX_CONTEXT_KEY].lines.map((line) => line.id)).toEqual(["a", "b"])
  })

  it("falls back to the items the workflow was given for a partial update", () => {
    const context = contextFromOrder({ order: {}, items: [item("a", "01-mist-matcha")] })
    expect(context[US_SALES_TAX_CONTEXT_KEY].lines).toEqual([
      { id: "a", quantity: 1, unit_price: 10, tax_code: "txcd_41050008" },
    ])
  })

  it("is empty when a partial update has neither, such as a shipping-only change", () => {
    for (const input of [
      { order: {} },
      { order: null, items: null },
      { order: { items: [] }, items: undefined },
    ]) {
      expect(contextFromOrder(input)).toEqual({ [US_SALES_TAX_CONTEXT_KEY]: { lines: [] } })
    }
  })
})
