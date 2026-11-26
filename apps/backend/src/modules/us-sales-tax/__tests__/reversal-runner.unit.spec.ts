import {
  ORDER_REVERSALS_METADATA_KEY,
  ORDER_TRANSACTION_METADATA_KEY,
} from "../constants"
import { reverseAndRecordRefunds } from "../reversal-runner"
import type { ReversalOrder, ReversalRefund } from "../reversal"
import type { CreateReversalInput, TaxEngine } from "../types"

function makeOrder(metadata: Record<string, unknown> | null = {
  [ORDER_TRANSACTION_METADATA_KEY]: "tax_orig_1",
}): ReversalOrder {
  return { id: "order_01", currency_code: "usd", metadata }
}

function makeEngine() {
  const createReversal = jest.fn(async (input: CreateReversalInput) => ({
    id: `taxrev_${input.reference}`,
  }))
  const engine: TaxEngine = {
    calculate: jest.fn(),
    createTransaction: jest.fn(),
    createReversal,
  }
  return { engine, createReversal }
}

function makeLogger() {
  return { info: jest.fn(), warn: jest.fn(), error: jest.fn() }
}

type SetupOptions = {
  order?: ReversalOrder | null
  refunds?: ReversalRefund[]
}

function setup(options: SetupOptions = {}) {
  // `"order" in options` keeps an explicit undefined from falling back to a default order.
  const order = "order" in options ? options.order : makeOrder()
  const refunds = options.refunds ?? [{ id: "re_1", amount: 12.34 }]
  const { engine, createReversal } = makeEngine()
  const logger = makeLogger()
  const queryOrder = jest.fn(async (_orderId: string) => order)
  const saveMetadata = jest.fn(async (_orderId: string, _metadata: Record<string, unknown>) => {})
  const run = () =>
    reverseAndRecordRefunds({
      orderId: "order_01",
      refunds,
      queryOrder,
      saveMetadata,
      engine,
      logger,
    })
  return { run, queryOrder, saveMetadata, createReversal, logger }
}

describe("reverseAndRecordRefunds", () => {
  it("reverses the refund and saves the merged metadata, keeping every other key", async () => {
    const { run, saveMetadata, createReversal, logger } = setup({
      order: makeOrder({
        [ORDER_TRANSACTION_METADATA_KEY]: "tax_orig_1",
        [ORDER_REVERSALS_METADATA_KEY]: { re_0: "taxrev_old" },
        flight_credit_code: "FLIGHT-1",
      }),
      refunds: [{ id: "re_1", amount: 12.34 }],
    })

    const results = await run()

    expect(createReversal).toHaveBeenCalledWith({
      originalTransactionId: "tax_orig_1",
      reference: "refund:re_1",
      idempotencyKey: "us-sales-tax-refund-re_1",
      flatAmountCents: -1234,
    })
    expect(saveMetadata).toHaveBeenCalledTimes(1)
    expect(saveMetadata).toHaveBeenCalledWith("order_01", {
      [ORDER_TRANSACTION_METADATA_KEY]: "tax_orig_1",
      [ORDER_REVERSALS_METADATA_KEY]: {
        re_0: "taxrev_old",
        re_1: "taxrev_refund:re_1",
      },
      flight_credit_code: "FLIGHT-1",
    })
    expect(results).toEqual([
      { refundId: "re_1", status: "reversed", reversalId: "taxrev_refund:re_1" },
    ])
    expect(logger.info).toHaveBeenCalledTimes(1)
    expect(String(logger.info.mock.calls[0][0])).toMatch(/^\[us-sales-tax\] /)
    expect(String(logger.info.mock.calls[0][0])).toContain("order_01")
    expect(logger.error).not.toHaveBeenCalled()
  })

  it("does not call the engine again for a refund that was already reversed", async () => {
    const { run, saveMetadata, createReversal, logger } = setup({
      order: makeOrder({
        [ORDER_TRANSACTION_METADATA_KEY]: "tax_orig_1",
        [ORDER_REVERSALS_METADATA_KEY]: { re_1: "taxrev_from_admin_refund" },
      }),
      refunds: [{ id: "re_1", amount: 12.34 }],
    })

    const results = await run()

    expect(createReversal).not.toHaveBeenCalled()
    expect(saveMetadata).not.toHaveBeenCalled()
    expect(results).toEqual([{ refundId: "re_1", status: "already_reversed" }])
    expect(logger.error).not.toHaveBeenCalled()
  })

  it("reverses only the new refund when another was already reversed, and keeps both entries", async () => {
    const { run, saveMetadata, createReversal } = setup({
      order: makeOrder({
        [ORDER_TRANSACTION_METADATA_KEY]: "tax_orig_1",
        [ORDER_REVERSALS_METADATA_KEY]: { re_1: "taxrev_old" },
      }),
      refunds: [
        { id: "re_1", amount: 5 },
        { id: "re_2", amount: 6 },
      ],
    })

    await run()

    expect(createReversal).toHaveBeenCalledTimes(1)
    expect(createReversal.mock.calls[0][0].reference).toBe("refund:re_2")
    expect(saveMetadata.mock.calls[0][1][ORDER_REVERSALS_METADATA_KEY]).toEqual({
      re_1: "taxrev_old",
      re_2: "taxrev_refund:re_2",
    })
  })

  it("does not save when nothing was reversed", async () => {
    for (const metadata of [null, {}]) {
      const { run, saveMetadata, createReversal } = setup({ order: makeOrder(metadata) })

      const results = await run()

      expect(createReversal).not.toHaveBeenCalled()
      expect(saveMetadata).not.toHaveBeenCalled()
      expect(results).toEqual([{ refundId: "re_1", status: "skipped_no_transaction" }])
    }
  })

  it("warns and does not throw when the order is missing", async () => {
    for (const order of [null, undefined]) {
      const { run, saveMetadata, createReversal, logger } = setup({ order })

      await expect(run()).resolves.toEqual([])

      expect(createReversal).not.toHaveBeenCalled()
      expect(saveMetadata).not.toHaveBeenCalled()
      expect(logger.warn).toHaveBeenCalledTimes(1)
      expect(String(logger.warn.mock.calls[0][0])).toMatch(/^\[us-sales-tax\] /)
      expect(String(logger.warn.mock.calls[0][0])).toContain("order_01")
    }
  })

  it("logs an engine failure, saves nothing and does not throw", async () => {
    const { run, saveMetadata, createReversal, logger } = setup()
    createReversal.mockRejectedValueOnce(new Error("stripe down"))

    const results = await run()

    expect(results).toEqual([{ refundId: "re_1", status: "failed", message: "stripe down" }])
    expect(saveMetadata).not.toHaveBeenCalled()
    expect(logger.error).toHaveBeenCalledWith(
      "[us-sales-tax] reversal failed for refund re_1 on order order_01: stripe down"
    )
    expect(logger.info).not.toHaveBeenCalled()
  })

  it("still saves the refunds that worked when another one fails", async () => {
    const { run, saveMetadata, createReversal } = setup({
      refunds: [
        { id: "re_1", amount: 5 },
        { id: "re_2", amount: 6 },
      ],
    })
    createReversal.mockRejectedValueOnce(new Error("blip"))

    await run()

    expect(saveMetadata).toHaveBeenCalledTimes(1)
    expect(saveMetadata.mock.calls[0][1][ORDER_REVERSALS_METADATA_KEY]).toEqual({
      re_2: "taxrev_refund:re_2",
    })
  })

  it("logs a save failure with the reversal ids, and does not throw", async () => {
    const { run, saveMetadata, logger } = setup()
    saveMetadata.mockRejectedValueOnce(new Error("Order with id order_01 has been canceled."))

    const results = await run()

    expect(results).toEqual([
      { refundId: "re_1", status: "reversed", reversalId: "taxrev_refund:re_1" },
    ])
    expect(logger.error).toHaveBeenCalledTimes(1)
    const message = String(logger.error.mock.calls[0][0])
    expect(message).toMatch(/^\[us-sales-tax\] /)
    expect(message).toContain("order_01")
    expect(message).toContain("has been canceled")
    expect(message).toContain("re_1")
    expect(message).toContain("taxrev_refund:re_1")
    expect(logger.info).not.toHaveBeenCalled()
  })

  it("logs a failed order lookup and does not throw", async () => {
    const { run, queryOrder, createReversal, logger } = setup()
    queryOrder.mockRejectedValueOnce(new Error("db down"))

    await expect(run()).resolves.toEqual([])

    expect(createReversal).not.toHaveBeenCalled()
    expect(logger.error).toHaveBeenCalledWith(
      "[us-sales-tax] reversal failed for order order_01: db down"
    )
  })

  it("describes a non-Error lookup failure", async () => {
    const { run, queryOrder, logger } = setup()
    queryOrder.mockRejectedValueOnce("plain text")

    await run()

    expect(logger.error).toHaveBeenCalledWith(
      "[us-sales-tax] reversal failed for order order_01: plain text"
    )
  })

  it("does nothing, not even a lookup, when there are no refunds", async () => {
    const { run, queryOrder, saveMetadata, createReversal, logger } = setup({ refunds: [] })

    await expect(run()).resolves.toEqual([])

    expect(queryOrder).not.toHaveBeenCalled()
    expect(createReversal).not.toHaveBeenCalled()
    expect(saveMetadata).not.toHaveBeenCalled()
    expect(logger.info).not.toHaveBeenCalled()
    expect(logger.warn).not.toHaveBeenCalled()
    expect(logger.error).not.toHaveBeenCalled()
  })

  it("never mutates the order it was given", async () => {
    const order = makeOrder({
      [ORDER_TRANSACTION_METADATA_KEY]: "tax_orig_1",
      [ORDER_REVERSALS_METADATA_KEY]: { re_0: "taxrev_old" },
    })
    const snapshot = JSON.parse(JSON.stringify(order))
    const { run, saveMetadata } = setup({ order })

    await run()

    expect(JSON.parse(JSON.stringify(order))).toEqual(snapshot)
    expect(saveMetadata.mock.calls[0][1]).not.toBe(order.metadata)
  })
})

describe("reverseAndRecordRefunds re-reads the order before saving", () => {
  it("saves against the current metadata and keeps a concurrent writer's reversal and keys", async () => {
    const { run, queryOrder, saveMetadata } = setup()
    const concurrent = makeOrder({
      [ORDER_TRANSACTION_METADATA_KEY]: "tax_orig_1",
      [ORDER_REVERSALS_METADATA_KEY]: { re_other: "taxrev_other" },
      flight_credit_code: "FC-1",
    })
    queryOrder.mockResolvedValueOnce(makeOrder()).mockResolvedValueOnce(concurrent)

    await run()

    expect(queryOrder).toHaveBeenCalledTimes(2)
    expect(saveMetadata).toHaveBeenCalledWith("order_01", {
      [ORDER_TRANSACTION_METADATA_KEY]: "tax_orig_1",
      flight_credit_code: "FC-1",
      [ORDER_REVERSALS_METADATA_KEY]: {
        re_other: "taxrev_other",
        re_1: "taxrev_refund:re_1",
      },
    })
  })

  it("does not look the order up a second time when nothing was reversed", async () => {
    const { run, queryOrder, saveMetadata } = setup({
      order: makeOrder({
        [ORDER_TRANSACTION_METADATA_KEY]: "tax_orig_1",
        [ORDER_REVERSALS_METADATA_KEY]: { re_1: "taxrev_old" },
      }),
    })

    await run()

    expect(queryOrder).toHaveBeenCalledTimes(1)
    expect(saveMetadata).not.toHaveBeenCalled()
  })

  it("logs the reversal ids when the order cannot be found again", async () => {
    const { run, queryOrder, saveMetadata, logger } = setup()
    queryOrder.mockResolvedValueOnce(makeOrder()).mockResolvedValueOnce(null)

    await expect(run()).resolves.toEqual([
      { refundId: "re_1", status: "reversed", reversalId: "taxrev_refund:re_1" },
    ])

    expect(saveMetadata).not.toHaveBeenCalled()
    const message = String(logger.error.mock.calls[0][0])
    expect(message).toContain("re_1=taxrev_refund:re_1")
    expect(message).toContain("could not be found again")
    expect(logger.info).not.toHaveBeenCalled()
  })

  it("logs the reversal ids when the second lookup throws", async () => {
    const { run, queryOrder, saveMetadata, logger } = setup()
    queryOrder.mockResolvedValueOnce(makeOrder()).mockRejectedValueOnce(new Error("db blip"))

    await run()

    expect(saveMetadata).not.toHaveBeenCalled()
    expect(String(logger.error.mock.calls[0][0])).toContain("db blip")
    expect(String(logger.error.mock.calls[0][0])).toContain("re_1=taxrev_refund:re_1")
  })

  it("tolerates an order whose metadata was cleared in the meantime", async () => {
    const { run, queryOrder, saveMetadata } = setup()
    queryOrder.mockResolvedValueOnce(makeOrder()).mockResolvedValueOnce(makeOrder(null))

    await run()

    expect(saveMetadata).toHaveBeenCalledWith("order_01", {
      [ORDER_REVERSALS_METADATA_KEY]: { re_1: "taxrev_refund:re_1" },
    })
  })
})

describe("reverseAndRecordRefunds warns about refunds it cannot reverse", () => {
  it("warns once per refund when the order has no Stripe tax transaction", async () => {
    const { run, saveMetadata, createReversal, logger } = setup({
      order: makeOrder({}),
      refunds: [
        { id: "re_1", amount: 5 },
        { id: "re_2", amount: 6 },
      ],
    })

    await run()

    expect(createReversal).not.toHaveBeenCalled()
    expect(saveMetadata).not.toHaveBeenCalled()
    expect(logger.warn).toHaveBeenCalledTimes(2)
    expect(logger.warn).toHaveBeenCalledWith(
      "[us-sales-tax] order order_01 has no Stripe tax transaction recorded, so refund re_1 was not reversed"
    )
    expect(logger.warn).toHaveBeenCalledWith(
      "[us-sales-tax] order order_01 has no Stripe tax transaction recorded, so refund re_2 was not reversed"
    )
  })

  it("does not warn for refunds that were reversed or skipped for other reasons", async () => {
    const { run, logger } = setup({
      order: makeOrder({
        [ORDER_TRANSACTION_METADATA_KEY]: "tax_orig_1",
        [ORDER_REVERSALS_METADATA_KEY]: { re_done: "taxrev_old" },
      }),
      refunds: [
        { id: "re_done", amount: 5 },
        { id: "re_zero", amount: 0 },
        { id: "re_new", amount: 3 },
      ],
    })

    await run()

    expect(logger.warn).not.toHaveBeenCalled()
  })
})
