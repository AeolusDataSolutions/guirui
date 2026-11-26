import { ORDER_TRANSACTION_METADATA_KEY } from "../constants"
import type { CommitOrder } from "../commit"
import { commitAndRecordOrderTax } from "../commit-runner"
import type { CalcInput, CalcResult, TaxEngine } from "../types"

function makeOrder(overrides: Partial<CommitOrder> = {}): CommitOrder {
  return {
    id: "order_01",
    currency_code: "usd",
    metadata: { gift_note: "hello" },
    tax_total: 1.54,
    shipping_address: { country_code: "us", province: "wa", city: "Seattle", postal_code: "98104" },
    items: [
      { id: "li_1", quantity: 1, product_handle: "01-mist-matcha", total: 16.53, tax_total: 1.54 },
    ],
    shipping_methods: [],
    ...overrides,
  }
}

function setup(options: { order?: CommitOrder | null } = {}) {
  const order = "order" in options ? options.order : makeOrder()
  const calculate = jest.fn(async (input: CalcInput): Promise<CalcResult> => ({
    id: "taxcalc_1",
    lines: input.lines.map((line) => ({ amount: line.amount, amountTax: 154 })),
    shipping: null,
    totalTax: 154,
  }))
  const createTransaction = jest.fn(async () => ({ id: "tax_1" }))
  const engine: TaxEngine = { calculate, createTransaction, createReversal: jest.fn() }
  const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn() }
  const loadOrder = jest.fn(async (_id: string) => order)
  const loadMetadata = jest.fn(async (_id: string) => ({
    metadata: order?.metadata ?? null,
  }) as { metadata?: Record<string, unknown> | null } | null | undefined)
  const saveMetadata = jest.fn(async (_id: string, _metadata: Record<string, unknown>) => {})
  const run = () =>
    commitAndRecordOrderTax({
      orderId: "order_01",
      loadOrder,
      loadMetadata,
      saveMetadata,
      engine,
      logger,
    })
  return { run, loadOrder, loadMetadata, saveMetadata, createTransaction, logger }
}

describe("commitAndRecordOrderTax", () => {
  it("commits and saves the transaction id into the current metadata", async () => {
    const { run, saveMetadata, logger } = setup()

    const result = await run()

    expect(result).toMatchObject({ status: "committed", transactionId: "tax_1" })
    expect(saveMetadata).toHaveBeenCalledWith("order_01", {
      gift_note: "hello",
      [ORDER_TRANSACTION_METADATA_KEY]: "tax_1",
    })
    expect(logger.info).toHaveBeenCalledWith(
      "[us-sales-tax] committed order order_01 as tax_1 (154 cents of tax)"
    )
    expect(logger.error).not.toHaveBeenCalled()
  })

  it("keeps keys a concurrent writer added while the Stripe calls were running", async () => {
    const { run, loadMetadata, saveMetadata } = setup()
    loadMetadata.mockResolvedValueOnce({
      metadata: { gift_note: "hello", flight_credit_code: "FC-9" },
    })

    await run()

    expect(saveMetadata).toHaveBeenCalledWith("order_01", {
      gift_note: "hello",
      flight_credit_code: "FC-9",
      [ORDER_TRANSACTION_METADATA_KEY]: "tax_1",
    })
  })

  it("saves against metadata read after the order was loaded, not before", async () => {
    const { run, loadOrder, loadMetadata, createTransaction } = setup()
    const sequence: string[] = []
    loadOrder.mockImplementationOnce(async () => {
      sequence.push("loadOrder")
      return makeOrder()
    })
    createTransaction.mockImplementationOnce(async () => {
      sequence.push("createTransaction")
      return { id: "tax_1" }
    })
    loadMetadata.mockImplementationOnce(async () => {
      sequence.push("loadMetadata")
      return { metadata: {} }
    })

    await run()

    expect(sequence).toEqual(["loadOrder", "createTransaction", "loadMetadata"])
  })

  it("handles an order whose metadata is empty", async () => {
    const { run, loadMetadata, saveMetadata } = setup()
    loadMetadata.mockResolvedValueOnce({ metadata: null })

    await run()

    expect(saveMetadata).toHaveBeenCalledWith("order_01", {
      [ORDER_TRANSACTION_METADATA_KEY]: "tax_1",
    })
  })

  it("does not save for an order that was already committed or is not US", async () => {
    const committed = setup({
      order: makeOrder({ metadata: { [ORDER_TRANSACTION_METADATA_KEY]: "tax_old" } }),
    })
    await expect(committed.run()).resolves.toEqual({ status: "already_committed" })
    expect(committed.saveMetadata).not.toHaveBeenCalled()
    expect(committed.loadMetadata).not.toHaveBeenCalled()

    const foreign = setup({
      order: makeOrder({ shipping_address: { country_code: "ca", postal_code: "M5V 2T6" } }),
    })
    await expect(foreign.run()).resolves.toEqual({ status: "skipped" })
    expect(foreign.saveMetadata).not.toHaveBeenCalled()
  })

  it("warns and returns null when the order is missing", async () => {
    const { run, logger, createTransaction } = setup({ order: null })

    await expect(run()).resolves.toBeNull()

    expect(logger.warn).toHaveBeenCalledWith("[us-sales-tax] order order_01 not found, nothing to commit")
    expect(createTransaction).not.toHaveBeenCalled()
  })

  it("logs the transaction id when saving fails, for example on a canceled order", async () => {
    const { run, saveMetadata, logger } = setup()
    saveMetadata.mockRejectedValueOnce(new Error("save failed"))

    const result = await run()

    expect(result).toMatchObject({ status: "committed" })
    expect(logger.error).toHaveBeenCalledWith(
      "[us-sales-tax] committed order order_01 in Stripe as tax_1 but could not record it: save failed"
    )
    expect(logger.info).not.toHaveBeenCalled()
  })

  it("logs the transaction id when the order cannot be found again", async () => {
    const { run, loadMetadata, saveMetadata, logger } = setup()
    loadMetadata.mockResolvedValueOnce(null)

    await run()

    expect(saveMetadata).not.toHaveBeenCalled()
    expect(String(logger.error.mock.calls[0][0])).toContain("as tax_1 but could not record it")
    expect(String(logger.error.mock.calls[0][0])).toContain("could not be found again")
  })

  it("logs and returns null when Stripe fails, without throwing", async () => {
    const { run, createTransaction, saveMetadata, logger } = setup()
    createTransaction.mockRejectedValueOnce(new Error("stripe down"))

    await expect(run()).resolves.toBeNull()

    expect(saveMetadata).not.toHaveBeenCalled()
    expect(logger.error).toHaveBeenCalledWith(
      "[us-sales-tax] commit failed for order order_01: stripe down"
    )
  })

  it("describes a non-Error failure", async () => {
    const { run, loadOrder, logger } = setup()
    loadOrder.mockRejectedValueOnce("plain text")

    await run()

    expect(logger.error).toHaveBeenCalledWith(
      "[us-sales-tax] commit failed for order order_01: plain text"
    )
  })
})
