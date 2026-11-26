import type {
  ItemTaxCalculationLine,
  ShippingTaxCalculationLine,
  TaxCalculationContext,
} from "@medusajs/framework/types"
import { contextFromCart } from "../context"
import UsSalesTaxProvider from "../service"
import type { CalcInput, CalcResult, TaxEngine } from "../types"

const TEA = "txcd_41050008"
const GENERAL = "txcd_99999999"

/** A cart as refreshCartItemsWorkflow refetches it: line item columns plus shipping. */
const cart = {
  items: [
    { id: "cali_tea", product_handle: "01-mist-matcha", product_type: "Tea", quantity: 2, unit_price: 24, is_giftcard: false },
    { id: "cali_whisk", product_handle: "whisk-and-bowl-set", product_type: "Accessory", quantity: 1, unit_price: 40, is_giftcard: false },
  ],
}

function itemLine(id: string, unitPrice: number, quantity: number): ItemTaxCalculationLine {
  return {
    line_item: { id, product_id: `prod_${id}`, quantity, unit_price: unitPrice, currency_code: "usd" },
    rates: [],
  }
}

function shippingLine(id: string, amount: number): ShippingTaxCalculationLine {
  return {
    shipping_line: { id, shipping_option_id: "so_1", unit_price: amount, currency_code: "usd" },
    rates: [],
  }
}

function makeContext(shippingMethods: Array<{ id: string; amount: number }>): TaxCalculationContext {
  return {
    address: { country_code: "us", postal_code: "94105", province_code: "ca", city: "San Francisco" },
    shipping_methods: shippingMethods.map((method) => ({
      ...method,
      name: "Standard",
      shipping_option_id: "so_1",
    })),
    additional_context: contextFromCart(cart),
  }
}

function makeProvider() {
  const calculate = jest.fn(async (input: CalcInput): Promise<CalcResult> => {
    const lines = input.lines.map((line) => ({
      amount: line.amount,
      amountTax: Math.round(line.amount * 0.1),
    }))
    const shipping = input.shippingCents > 0
      ? { amount: input.shippingCents, amountTax: Math.round(input.shippingCents * 0.1) }
      : null
    const totalTax = lines.reduce((sum, line) => sum + line.amountTax, 0) + (shipping?.amountTax ?? 0)
    return { id: "taxcalc_1", lines, shipping, totalTax }
  })
  const engine: TaxEngine = {
    calculate,
    createTransaction: jest.fn(async () => ({ id: "tax_1" })),
    createReversal: jest.fn(async () => ({ id: "taxrev_1" })),
  }
  const provider = new UsSalesTaxProvider({}, { apiKey: "sk_test_123" }, engine)
  return { provider, calculate }
}

describe("tax calls as Medusa's three tax workflows make them, with the full-cart context", () => {
  it("updateTaxLinesWorkflow: the items call and the shipping call share one Stripe calculation", async () => {
    const { provider, calculate } = makeProvider()
    const context = makeContext([{ id: "ship_1", amount: 5 }])

    const items = await provider.getTaxLines(
      [itemLine("cali_tea", 24, 2), itemLine("cali_whisk", 40, 1)],
      [],
      context
    )
    const shipping = await provider.getTaxLines([], [shippingLine("ship_1", 5)], context)

    expect(calculate).toHaveBeenCalledTimes(1)
    expect(calculate.mock.calls[0][0].lines.map((line) => line.taxCode)).toEqual([TEA, GENERAL])
    expect(items).toHaveLength(2)
    expect(shipping).toHaveLength(1)
  })

  it("upsertTaxLinesWorkflow after add shipping method: prices every cart item from the context", async () => {
    const { provider, calculate } = makeProvider()
    const context = makeContext([])

    const lines = await provider.getTaxLines([], [shippingLine("ship_1", 5)], context)

    expect(calculate).toHaveBeenCalledTimes(1)
    const input = calculate.mock.calls[0][0]
    expect(input.lines).toEqual([
      { amount: 4800, quantity: 2, taxCode: TEA },
      { amount: 4000, quantity: 1, taxCode: GENERAL },
    ])
    expect(input.shippingCents).toBe(500)
    expect(lines).toEqual([expect.objectContaining({ shipping_line_id: "ship_1", rate: 10 })])
  })

  it("upsertTaxLinesWorkflow after add to cart: a changed item gets its real tax code, not the default", async () => {
    const { provider, calculate } = makeProvider()
    const context = makeContext([{ id: "ship_1", amount: 5 }])

    const lines = await provider.getTaxLines([itemLine("cali_tea", 24, 2)], [], context)

    expect(calculate.mock.calls[0][0].lines).toEqual([{ amount: 4800, quantity: 2, taxCode: TEA }])
    expect(lines).toEqual([expect.objectContaining({ line_item_id: "cali_tea", rate: 10 })])
  })

  it("a subset items call and a later full shipping-only call are two calculations, each correct", async () => {
    const { provider, calculate } = makeProvider()
    const context = makeContext([{ id: "ship_1", amount: 5 }])

    await provider.getTaxLines([itemLine("cali_tea", 24, 2)], [], context)
    await provider.getTaxLines([], [shippingLine("ship_1", 5)], context)

    expect(calculate).toHaveBeenCalledTimes(2)
    expect(calculate.mock.calls[1][0].lines.map((line) => line.taxCode)).toEqual([TEA, GENERAL])
  })

  it("a subset that is the whole cart shares one calculation with the shipping call", async () => {
    const { provider, calculate } = makeProvider()
    const single = { items: [cart.items[0]] }
    const context: TaxCalculationContext = {
      ...makeContext([{ id: "ship_1", amount: 5 }]),
      additional_context: contextFromCart(single),
    }

    await provider.getTaxLines([itemLine("cali_tea", 24, 2)], [], context)
    await provider.getTaxLines([], [shippingLine("ship_1", 5)], context)

    expect(calculate).toHaveBeenCalledTimes(1)
  })

  it("without the hook, an added item falls back to the default tax code and shipping is untaxed", async () => {
    const { provider, calculate } = makeProvider()
    const bare: TaxCalculationContext = { ...makeContext([{ id: "ship_1", amount: 5 }]), additional_context: undefined }

    await provider.getTaxLines([itemLine("cali_tea", 24, 2)], [], bare)
    const shipping = await provider.getTaxLines([], [shippingLine("ship_1", 5)], bare)

    expect(calculate.mock.calls[0][0].lines[0].taxCode).toBe(GENERAL)
    expect(shipping).toEqual([])
    expect(calculate).toHaveBeenCalledTimes(1)
  })
})
