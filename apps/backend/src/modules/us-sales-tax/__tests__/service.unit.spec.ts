import { BigNumber, MedusaError } from "@medusajs/framework/utils"
import type {
  ItemTaxCalculationLine,
  ItemTaxLineDTO,
  ShippingTaxCalculationLine,
  ShippingTaxLineDTO,
  TaxCalculationContext,
} from "@medusajs/framework/types"
import UsSalesTaxProvider from "../service"
import { StripeTaxError } from "../stripe-tax-client"
import { US_SALES_TAX_CONTEXT_KEY } from "../constants"
import type { CalcInput, CalcResult, TaxEngine } from "../types"

const TEA = "txcd_41050008"
const GENERAL = "txcd_99999999"

function item(
  id: string,
  unitPrice: number | string | BigNumber | { value: string; precision: number },
  quantity = 1,
  currency = "usd"
): ItemTaxCalculationLine {
  return {
    line_item: {
      id,
      product_id: `prod_${id}`,
      quantity,
      unit_price: unitPrice as number,
      currency_code: currency,
    },
    rates: [],
  }
}

function ship(id: string, amount: number): ShippingTaxCalculationLine {
  return {
    shipping_line: {
      id,
      shipping_option_id: `so_${id}`,
      unit_price: amount,
      currency_code: "usd",
    },
    rates: [],
  }
}

function makeContext(overrides: Partial<TaxCalculationContext> = {}): TaxCalculationContext {
  return {
    address: {
      country_code: "us",
      province_code: "wa",
      city: "Seattle",
      postal_code: "98104",
      address_1: "1 Pike St",
    },
    shipping_methods: [{ id: "ship_1", name: "Standard", shipping_option_id: "so_1", amount: 3 }],
    additional_context: {
      [US_SALES_TAX_CONTEXT_KEY]: {
        lines: [
          { id: "a", quantity: 1, unit_price: 14.99, tax_code: TEA },
          { id: "b", quantity: 2, unit_price: 40, tax_code: GENERAL },
        ],
      },
    },
    ...overrides,
  }
}

function makeEngine(rate = 0.1) {
  const calculate = jest.fn(async (input: CalcInput): Promise<CalcResult> => {
    const lines = input.lines.map((line) => ({
      amount: line.amount,
      amountTax: Math.round(line.amount * rate),
    }))
    const shipping =
      input.shippingCents > 0
        ? { amount: input.shippingCents, amountTax: Math.round(input.shippingCents * rate) }
        : null
    const totalTax =
      lines.reduce((sum, line) => sum + line.amountTax, 0) + (shipping?.amountTax ?? 0)
    return { id: "taxcalc_1", lines, shipping, totalTax }
  })
  const createTransaction = jest.fn(async () => ({ id: "tax_1" }))
  const engine: TaxEngine = { calculate, createTransaction }
  return { engine, calculate, createTransaction }
}

function makeProvider(engine: TaxEngine): UsSalesTaxProvider {
  return new UsSalesTaxProvider({}, { apiKey: "sk_test_123" }, engine)
}

function itemLine(lines: unknown[], id: string): ItemTaxLineDTO | undefined {
  return (lines as ItemTaxLineDTO[]).find((line) => line.line_item_id === id)
}

function shippingLine(lines: unknown[], id: string): ShippingTaxLineDTO | undefined {
  return (lines as ShippingTaxLineDTO[]).find((line) => line.shipping_line_id === id)
}

describe("UsSalesTaxProvider construction", () => {
  it("exposes its identifier", () => {
    expect(UsSalesTaxProvider.identifier).toBe("us-sales-tax")
    expect(makeProvider(makeEngine().engine).getIdentifier()).toBe("us-sales-tax")
  })

  it("requires an api key", () => {
    expect(() => new UsSalesTaxProvider({}, { apiKey: "" })).toThrow(MedusaError)
    expect(() => new UsSalesTaxProvider({}, {} as { apiKey: string })).toThrow(MedusaError)
    expect(() => UsSalesTaxProvider.validateOptions({})).toThrow(MedusaError)
    expect(() => UsSalesTaxProvider.validateOptions({ apiKey: "sk_test_123" })).not.toThrow()
  })
})

describe("UsSalesTaxProvider.getTaxLines address gating", () => {
  it("returns no lines for a non-US address without calling Stripe", async () => {
    const { engine, calculate } = makeEngine()
    const context = makeContext()
    const lines = await makeProvider(engine).getTaxLines(
      [item("a", 14.99)],
      [],
      { ...context, address: { ...context.address, country_code: "ca" } }
    )

    expect(lines).toEqual([])
    expect(calculate).not.toHaveBeenCalled()
  })

  it("treats the country code case-insensitively", async () => {
    const { engine, calculate } = makeEngine()
    const context = makeContext()
    await makeProvider(engine).getTaxLines(
      [item("a", 14.99)],
      [],
      { ...context, address: { ...context.address, country_code: "US" } }
    )

    expect(calculate).toHaveBeenCalledTimes(1)
  })

  it("returns no lines when the postal code is missing", async () => {
    const { engine, calculate } = makeEngine()
    const context = makeContext()
    const lines = await makeProvider(engine).getTaxLines(
      [item("a", 14.99)],
      [],
      { ...context, address: { ...context.address, postal_code: undefined } }
    )

    expect(lines).toEqual([])
    expect(calculate).not.toHaveBeenCalled()
  })

  it("returns no lines when no state can be determined", async () => {
    const { engine, calculate } = makeEngine()
    const context = makeContext()
    for (const province_code of [undefined, null, "", "  "]) {
      const lines = await makeProvider(engine).getTaxLines(
        [item("a", 14.99)],
        [],
        { ...context, address: { ...context.address, province_code } }
      )
      expect(lines).toEqual([])
    }
    expect(calculate).not.toHaveBeenCalled()
  })

  it("returns no lines when there are no item lines at all", async () => {
    const { engine, calculate } = makeEngine()
    const lines = await makeProvider(engine).getTaxLines(
      [],
      [ship("ship_1", 3)],
      makeContext({ additional_context: undefined })
    )

    expect(lines).toEqual([])
    expect(calculate).not.toHaveBeenCalled()
  })
})

describe("UsSalesTaxProvider.getTaxLines cart flow", () => {
  it("makes exactly one Stripe request across the items call and the shipping call", async () => {
    const { engine, calculate } = makeEngine()
    const provider = makeProvider(engine)
    const context = makeContext()

    const itemResult = await provider.getTaxLines(
      [item("a", 14.99), item("b", 40, 2)],
      [],
      context
    )
    const shippingResult = await provider.getTaxLines([], [ship("ship_1", 3)], context)

    expect(calculate).toHaveBeenCalledTimes(1)

    const input = calculate.mock.calls[0][0]
    expect(input.currency).toBe("usd")
    expect(input.shippingCents).toBe(300)
    expect(input.lines).toEqual([
      { amount: 1499, quantity: 1, taxCode: TEA },
      { amount: 8000, quantity: 2, taxCode: GENERAL },
    ])
    expect(input.address).toEqual({
      line1: "1 Pike St",
      line2: undefined,
      city: "Seattle",
      state: "WA",
      postalCode: "98104",
      country: "US",
    })

    expect(itemResult).toHaveLength(2)
    expect(itemResult.every((line) => "line_item_id" in line)).toBe(true)
    expect(shippingResult).toHaveLength(1)
    expect((shippingResult[0] as ShippingTaxLineDTO).shipping_line_id).toBe("ship_1")
  })

  it("returns only the lines that were asked for", async () => {
    const { engine } = makeEngine()
    const provider = makeProvider(engine)
    const context = makeContext()

    const itemsOnly = await provider.getTaxLines([item("a", 14.99), item("b", 40, 2)], [], context)
    expect(itemsOnly.map((l) => (l as ItemTaxLineDTO).line_item_id)).toEqual(["a", "b"])
    expect(itemsOnly.some((l) => "shipping_line_id" in l)).toBe(false)

    const shippingOnly = await provider.getTaxLines([], [ship("ship_1", 3)], context)
    expect(shippingOnly.some((l) => "line_item_id" in l)).toBe(false)
  })

  it("handles items and shipping in one call", async () => {
    const { engine, calculate } = makeEngine()
    const lines = await makeProvider(engine).getTaxLines(
      [item("a", 14.99)],
      [ship("ship_1", 3)],
      makeContext({ shipping_methods: undefined, additional_context: undefined })
    )

    expect(calculate).toHaveBeenCalledTimes(1)
    expect(calculate.mock.calls[0][0].shippingCents).toBe(300)
    expect(itemLine(lines, "a")).toBeDefined()
    expect(shippingLine(lines, "ship_1")).toBeDefined()
  })

  it("answers a shipping-only call from additional_context and still calls Stripe once", async () => {
    const { engine, calculate } = makeEngine()
    const lines = await makeProvider(engine).getTaxLines(
      [],
      [ship("ship_1", 3)],
      makeContext()
    )

    expect(calculate).toHaveBeenCalledTimes(1)
    expect(calculate.mock.calls[0][0].lines).toHaveLength(2)
    expect(lines).toHaveLength(1)
    expect(shippingLine(lines, "ship_1")).toMatchObject({ rate: 10 })
  })

  it("sums several shipping lines into one Stripe shipping cost and shares the rate", async () => {
    const { engine, calculate } = makeEngine()
    const lines = await makeProvider(engine).getTaxLines(
      [],
      [ship("s1", 3), ship("s2", 2)],
      makeContext()
    )

    expect(calculate.mock.calls[0][0].shippingCents).toBe(500)
    expect(shippingLine(lines, "s1")?.rate).toBe(10)
    expect(shippingLine(lines, "s2")?.rate).toBe(10)
  })

  it("does not send zero-cost shipping", async () => {
    const { engine, calculate } = makeEngine()
    const lines = await makeProvider(engine).getTaxLines(
      [],
      [ship("ship_1", 0)],
      makeContext({ shipping_methods: [{ id: "ship_1", name: "Free", shipping_option_id: "so_1", amount: 0 }] })
    )

    expect(calculate.mock.calls[0][0].shippingCents).toBe(0)
    expect(lines).toEqual([])
  })

  it("does not share a cached result between different carts", async () => {
    const { engine, calculate } = makeEngine()
    const provider = makeProvider(engine)

    await provider.getTaxLines([item("a", 14.99)], [], makeContext())
    await provider.getTaxLines([item("a", 15.99)], [], makeContext())
    await provider.getTaxLines(
      [item("a", 14.99)],
      [],
      makeContext({
        address: { country_code: "us", province_code: "ny", postal_code: "10001" },
      })
    )

    expect(calculate).toHaveBeenCalledTimes(3)
  })
})

describe("UsSalesTaxProvider.getTaxLines tax line shape", () => {
  it("derives the rate from Stripe's tax over the line amount", async () => {
    const { engine, calculate } = makeEngine()
    calculate.mockResolvedValueOnce({
      id: "taxcalc_1",
      lines: [{ amount: 1499, amountTax: 154 }],
      shipping: null,
      totalTax: 154,
    })

    const lines = await makeProvider(engine).getTaxLines(
      [item("a", 14.99)],
      [],
      makeContext({ shipping_methods: undefined })
    )

    // 154 / 1499 * 100 = 10.2735156..., rounded to 6 decimals.
    expect(lines).toEqual([
      {
        rate: 10.273516,
        name: "Sales tax (WA)",
        code: "us-wa-sales-tax",
        provider_id: "us-sales-tax",
        line_item_id: "a",
      },
    ])
  })

  it("scales tax proportionally when Medusa applies a discount to the rate", async () => {
    const { engine, calculate } = makeEngine()
    calculate.mockResolvedValueOnce({
      id: "taxcalc_1",
      lines: [{ amount: 1500, amountTax: 150 }],
      shipping: null,
      totalTax: 150,
    })

    const [line] = await makeProvider(engine).getTaxLines(
      [item("a", 15)],
      [],
      makeContext({ shipping_methods: undefined })
    )

    const discountedAmount = 750
    expect((discountedAmount * line.rate) / 100).toBeCloseTo(75, 6)
  })

  it("omits lines where Stripe charged no tax", async () => {
    const { engine, calculate } = makeEngine()
    calculate.mockResolvedValueOnce({
      id: "taxcalc_1",
      lines: [
        { amount: 1499, amountTax: 0 },
        { amount: 8000, amountTax: 800 },
      ],
      shipping: { amount: 300, amountTax: 0 },
      totalTax: 800,
    })
    const provider = makeProvider(engine)
    const context = makeContext()

    const items = await provider.getTaxLines([item("a", 14.99), item("b", 40, 2)], [], context)
    expect(items.map((l) => (l as ItemTaxLineDTO).line_item_id)).toEqual(["b"])

    const shipping = await provider.getTaxLines([], [ship("ship_1", 3)], context)
    expect(shipping).toEqual([])
  })

  it("normalizes province codes into the state", async () => {
    for (const province_code of ["us-ca", "CA", "ca", " US-ca "]) {
      const { engine, calculate } = makeEngine()
      const context = makeContext()
      const [line] = await makeProvider(engine).getTaxLines(
        [item("a", 14.99)],
        [],
        { ...context, address: { ...context.address, province_code } }
      )

      expect(calculate.mock.calls[0][0].address.state).toBe("CA")
      expect(line.name).toBe("Sales tax (CA)")
      expect(line.code).toBe("us-ca-sales-tax")
    }
  })

  it("takes the tax code per item from additional_context and falls back to the default", async () => {
    const { engine, calculate } = makeEngine()
    await makeProvider(engine).getTaxLines(
      [item("a", 14.99), item("unknown", 5)],
      [],
      makeContext()
    )

    expect(calculate.mock.calls[0][0].lines.map((line) => line.taxCode)).toEqual([
      TEA,
      GENERAL,
    ])
  })

  it("uses the default tax code for everything when no context is supplied", async () => {
    const { engine, calculate } = makeEngine()
    await makeProvider(engine).getTaxLines(
      [item("a", 14.99), item("b", 5)],
      [],
      makeContext({ additional_context: undefined })
    )

    expect(calculate.mock.calls[0][0].lines.map((line) => line.taxCode)).toEqual([
      GENERAL,
      GENERAL,
    ])
  })
})

describe("UsSalesTaxProvider.getTaxLines money handling", () => {
  it("converts number, string and BigNumber-like prices to cents", async () => {
    const { engine, calculate } = makeEngine()
    await makeProvider(engine).getTaxLines(
      [
        item("a", 14.99),
        item("b", "19.99"),
        item("c", new BigNumber(24.5)),
        item("d", { value: "7.25", precision: 20 }),
      ],
      [],
      makeContext({ shipping_methods: undefined, additional_context: undefined })
    )

    expect(calculate.mock.calls[0][0].lines.map((line) => line.amount)).toEqual([
      1499, 1999, 2450, 725,
    ])
  })

  it("multiplies by quantity before rounding, avoiding float drift", async () => {
    const { engine, calculate } = makeEngine()
    await makeProvider(engine).getTaxLines(
      [item("a", 8.7, 3), item("b", 1.15, 3), item("c", 0.1, 3)],
      [],
      makeContext({ shipping_methods: undefined, additional_context: undefined })
    )

    const lines = calculate.mock.calls[0][0].lines
    expect(lines.map((line) => line.amount)).toEqual([2610, 345, 30])
    expect(lines.map((line) => line.quantity)).toEqual([3, 3, 3])
  })

  it("skips zero-amount lines and maps results back by position", async () => {
    const { engine, calculate } = makeEngine()
    const lines = await makeProvider(engine).getTaxLines(
      [item("free", 0), item("a", 10), item("b", 20)],
      [],
      makeContext({ shipping_methods: undefined, additional_context: undefined })
    )

    expect(calculate.mock.calls[0][0].lines.map((line) => line.amount)).toEqual([1000, 2000])
    expect(lines.map((l) => (l as ItemTaxLineDTO).line_item_id)).toEqual(["a", "b"])
    expect(itemLine(lines, "free")).toBeUndefined()
  })

  it("lowercases the currency and defaults to usd", async () => {
    const upper = makeEngine()
    await makeProvider(upper.engine).getTaxLines(
      [item("a", 10, 1, "USD")],
      [],
      makeContext({ shipping_methods: undefined })
    )
    expect(upper.calculate.mock.calls[0][0].currency).toBe("usd")

    const missing = makeEngine()
    const noCurrency = item("a", 10)
    await makeProvider(missing.engine).getTaxLines(
      [{ ...noCurrency, line_item: { ...noCurrency.line_item, currency_code: undefined } }],
      [],
      makeContext({ shipping_methods: undefined })
    )
    expect(missing.calculate.mock.calls[0][0].currency).toBe("usd")
  })

  it("does not mutate its inputs", async () => {
    const { engine } = makeEngine()
    const items = [item("a", 14.99)]
    const context = makeContext()
    const snapshot = JSON.parse(JSON.stringify({ items, context }))

    await makeProvider(engine).getTaxLines(items, [], context)

    expect(JSON.parse(JSON.stringify({ items, context }))).toEqual(snapshot)
  })
})

describe("UsSalesTaxProvider.getTaxLines failures", () => {
  it("maps an unusable address to a customer-safe INVALID_DATA error", async () => {
    const { engine, calculate } = makeEngine()
    calculate.mockRejectedValueOnce(
      new StripeTaxError("raw stripe text", {
        status: 400,
        code: "customer_tax_location_invalid",
        type: "invalid_request_error",
      })
    )

    const error = await makeProvider(engine)
      .getTaxLines([item("a", 14.99)], [], makeContext())
      .catch((e: unknown) => e)

    expect(error).toBeInstanceOf(MedusaError)
    expect((error as MedusaError).type).toBe(MedusaError.Types.INVALID_DATA)
    expect((error as MedusaError).message).toBe(
      "We could not calculate sales tax for that address. Check the ZIP code and state."
    )
  })

  it("maps any other failure to UNEXPECTED_STATE and never returns an empty result", async () => {
    const { engine, calculate } = makeEngine()
    calculate.mockRejectedValueOnce(new Error("boom"))

    const error = await makeProvider(engine)
      .getTaxLines([item("a", 14.99)], [], makeContext())
      .catch((e: unknown) => e)

    expect(error).toBeInstanceOf(MedusaError)
    expect((error as MedusaError).type).toBe(MedusaError.Types.UNEXPECTED_STATE)
    expect((error as MedusaError).message).toBe("Sales tax calculation failed: boom")
  })

  it("maps Stripe API errors with other codes to UNEXPECTED_STATE", async () => {
    const { engine, calculate } = makeEngine()
    calculate.mockRejectedValueOnce(
      new StripeTaxError("Invalid API Key provided", {
        status: 401,
        code: "api_key_invalid",
        type: "invalid_request_error",
      })
    )

    await expect(
      makeProvider(engine).getTaxLines([item("a", 14.99)], [], makeContext())
    ).rejects.toMatchObject({
      type: MedusaError.Types.UNEXPECTED_STATE,
      message: "Sales tax calculation failed: Invalid API Key provided",
    })
  })

  it("retries after a failure instead of caching it", async () => {
    const { engine, calculate } = makeEngine()
    calculate.mockRejectedValueOnce(new Error("blip"))
    const provider = makeProvider(engine)
    const context = makeContext()

    await expect(provider.getTaxLines([item("a", 14.99)], [], context)).rejects.toBeInstanceOf(
      MedusaError
    )
    const lines = await provider.getTaxLines([item("a", 14.99)], [], context)

    expect(lines.length).toBeGreaterThan(0)
    expect(calculate).toHaveBeenCalledTimes(2)
  })

  it("rejects an engine result whose line count does not match the request", async () => {
    const { engine, calculate } = makeEngine()
    calculate.mockResolvedValueOnce({
      id: "taxcalc_1",
      lines: [{ amount: 1499, amountTax: 154 }],
      shipping: null,
      totalTax: 154,
    })

    await expect(
      makeProvider(engine).getTaxLines(
        [item("a", 14.99), item("b", 5)],
        [],
        makeContext({ shipping_methods: undefined })
      )
    ).rejects.toMatchObject({ type: MedusaError.Types.UNEXPECTED_STATE })
  })
})
