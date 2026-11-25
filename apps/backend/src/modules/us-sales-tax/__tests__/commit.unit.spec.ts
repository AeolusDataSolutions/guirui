import { BigNumber } from "@medusajs/framework/utils"
import { buildOrderCalcInput, commitOrderTax, type CommitOrder } from "../commit"
import { ORDER_TRANSACTION_METADATA_KEY } from "../constants"
import type { CalcInput, CalcResult, TaxEngine } from "../types"

function makeOrder(overrides: Partial<CommitOrder> = {}): CommitOrder {
  return {
    id: "order_01",
    currency_code: "USD",
    metadata: null,
    tax_total: 1.54,
    shipping_address: {
      country_code: "us",
      province: "us-wa",
      city: "Seattle",
      postal_code: "98104",
      address_1: "1 Pike St",
      address_2: null,
    },
    items: [
      {
        id: "ordli_1",
        quantity: 1,
        product_handle: "01-mist-matcha",
        product_type: "Tea",
        total: 16.53,
        tax_total: 1.54,
        is_giftcard: false,
      },
    ],
    shipping_methods: [{ id: "ordsm_1", total: 3, tax_total: 0 }],
    ...overrides,
  }
}

function makeEngine(result?: Partial<CalcResult>) {
  const calculate = jest.fn(async (input: CalcInput): Promise<CalcResult> => ({
    id: "taxcalc_1",
    lines: input.lines.map((line) => ({ amount: line.amount, amountTax: 0 })),
    shipping: null,
    totalTax: 154,
    ...result,
  }))
  const createTransaction = jest.fn(async () => ({ id: "tax_1" }))
  const engine: TaxEngine = { calculate, createTransaction }
  return { engine, calculate, createTransaction }
}

describe("buildOrderCalcInput", () => {
  it("builds the calculation from after-discount, pre-tax amounts", () => {
    const input = buildOrderCalcInput(makeOrder())

    expect(input).toEqual({
      currency: "usd",
      address: {
        line1: "1 Pike St",
        line2: undefined,
        city: "Seattle",
        state: "WA",
        postalCode: "98104",
        country: "US",
      },
      lines: [
        {
          amount: 1499,
          quantity: 1,
          taxCode: "txcd_41050008",
          reference: "ordli_1",
        },
      ],
      shippingCents: 300,
    })
  })

  it("uses total minus tax_total, so discounts are already applied", () => {
    const input = buildOrderCalcInput(
      makeOrder({
        items: [
          {
            id: "ordli_1",
            quantity: 2,
            product_handle: "whisk-and-bowl-set",
            product_type: null,
            total: 21.6,
            tax_total: 1.6,
          },
        ],
        shipping_methods: [{ id: "ordsm_1", total: 5.5, tax_total: 0.5 }],
      })
    )

    expect(input.lines).toEqual([
      { amount: 2000, quantity: 2, taxCode: "txcd_99999999", reference: "ordli_1" },
    ])
    expect(input.shippingCents).toBe(500)
  })

  it("skips gift cards and zero-value lines, and sums shipping methods", () => {
    const input = buildOrderCalcInput(
      makeOrder({
        items: [
          { id: "gift", quantity: 1, product_handle: "gift-card", total: 50, tax_total: 0, is_giftcard: true },
          { id: "free", quantity: 1, product_handle: "x", total: 0, tax_total: 0 },
          { id: "paid", quantity: 3, product_handle: "ritual-starter", total: 70, tax_total: 0 },
        ],
        shipping_methods: [
          { id: "a", total: 3, tax_total: 0 },
          { id: "b", total: 0, tax_total: 0 },
          { id: "c", total: 2, tax_total: 0 },
        ],
      })
    )

    expect(input.lines).toEqual([
      { amount: 7000, quantity: 3, taxCode: "txcd_40050006", reference: "paid" },
    ])
    expect(input.shippingCents).toBe(500)
  })

  it("accepts string and BigNumber money values", () => {
    const input = buildOrderCalcInput(
      makeOrder({
        items: [
          {
            id: "a",
            quantity: 1,
            product_handle: "x",
            total: "16.53",
            tax_total: new BigNumber(1.54),
          },
        ],
        shipping_methods: [{ id: "s", total: { value: "3", precision: 20 }, tax_total: 0 }],
      })
    )

    expect(input.lines[0].amount).toBe(1499)
    expect(input.shippingCents).toBe(300)
  })

  it("does not mutate the order", () => {
    const order = makeOrder()
    const snapshot = JSON.parse(JSON.stringify(order))
    buildOrderCalcInput(order)
    expect(order).toEqual(snapshot)
  })
})

describe("commitOrderTax", () => {
  it("skips an order that already has a transaction id", async () => {
    const { engine, calculate, createTransaction } = makeEngine()
    const logger = { warn: jest.fn() }

    const result = await commitOrderTax({
      order: makeOrder({ metadata: { [ORDER_TRANSACTION_METADATA_KEY]: "tax_old" } }),
      engine,
      logger,
    })

    expect(result).toEqual({ status: "already_committed" })
    expect(calculate).not.toHaveBeenCalled()
    expect(createTransaction).not.toHaveBeenCalled()
  })

  it("skips non-US orders without calling Stripe", async () => {
    const { engine, calculate } = makeEngine()
    const order = makeOrder()

    const result = await commitOrderTax({
      order: {
        ...order,
        shipping_address: { ...order.shipping_address, country_code: "ca", province: "on" },
      },
      engine,
      logger: { warn: jest.fn() },
    })

    expect(result).toEqual({ status: "skipped" })
    expect(calculate).not.toHaveBeenCalled()
  })

  it("skips an order with no shipping address", async () => {
    const { engine, calculate } = makeEngine()
    const result = await commitOrderTax({
      order: makeOrder({ shipping_address: null }),
      engine,
      logger: { warn: jest.fn() },
    })

    expect(result).toEqual({ status: "skipped" })
    expect(calculate).not.toHaveBeenCalled()
  })

  it("skips an order with nothing taxable", async () => {
    const { engine, calculate } = makeEngine()
    const result = await commitOrderTax({
      order: makeOrder({
        items: [
          { id: "gift", quantity: 1, product_handle: "gift-card", total: 50, tax_total: 0, is_giftcard: true },
        ],
      }),
      engine,
      logger: { warn: jest.fn() },
    })

    expect(result).toEqual({ status: "skipped" })
    expect(calculate).not.toHaveBeenCalled()
  })

  it("fails loudly for a US order missing its postal code or state", async () => {
    const { engine } = makeEngine()
    const order = makeOrder()

    await expect(
      commitOrderTax({
        order: { ...order, shipping_address: { ...order.shipping_address, postal_code: null } },
        engine,
        logger: { warn: jest.fn() },
      })
    ).rejects.toThrow(/postal code|state/i)

    await expect(
      commitOrderTax({
        order: { ...order, shipping_address: { ...order.shipping_address, province: "" } },
        engine,
        logger: { warn: jest.fn() },
      })
    ).rejects.toThrow(/postal code|state/i)
  })

  it("calculates, creates the transaction with a stable reference and idempotency key", async () => {
    const { engine, calculate, createTransaction } = makeEngine()

    const result = await commitOrderTax({
      order: makeOrder(),
      engine,
      logger: { warn: jest.fn() },
    })

    expect(calculate).toHaveBeenCalledTimes(1)
    expect(createTransaction).toHaveBeenCalledWith({
      calculationId: "taxcalc_1",
      reference: "order_01",
      idempotencyKey: "us-sales-tax-commit-order_01",
    })
    expect(result).toEqual({
      status: "committed",
      transactionId: "tax_1",
      stripeTaxCents: 154,
      medusaTaxCents: 154,
    })
  })

  it("does not warn when Stripe and Medusa differ by one cent or less", async () => {
    const logger = { warn: jest.fn() }

    await commitOrderTax({
      order: makeOrder({ tax_total: 1.55 }),
      engine: makeEngine({ totalTax: 154 }).engine,
      logger,
    })
    await commitOrderTax({
      order: makeOrder({ tax_total: 1.54 }),
      engine: makeEngine({ totalTax: 154 }).engine,
      logger,
    })

    expect(logger.warn).not.toHaveBeenCalled()
  })

  it("warns when Stripe and Medusa differ by more than one cent, and still commits", async () => {
    const logger = { warn: jest.fn() }
    const { engine, createTransaction } = makeEngine({ totalTax: 157 })

    const result = await commitOrderTax({
      order: makeOrder({ tax_total: 1.54 }),
      engine,
      logger,
    })

    expect(logger.warn).toHaveBeenCalledTimes(1)
    const message = String(logger.warn.mock.calls[0][0])
    expect(message).toContain("order_01")
    expect(message).toContain("157")
    expect(message).toContain("154")
    expect(createTransaction).toHaveBeenCalledTimes(1)
    expect(result).toMatchObject({
      status: "committed",
      stripeTaxCents: 157,
      medusaTaxCents: 154,
    })
  })

  it("propagates engine failures so the subscriber can log them", async () => {
    const { engine, calculate } = makeEngine()
    calculate.mockRejectedValueOnce(new Error("stripe down"))

    await expect(
      commitOrderTax({ order: makeOrder(), engine, logger: { warn: jest.fn() } })
    ).rejects.toThrow("stripe down")
  })
})
