import { BigNumber } from "@medusajs/framework/utils"
import {
  ORDER_REVERSALS_METADATA_KEY,
  ORDER_TRANSACTION_METADATA_KEY,
} from "../constants"
import { reverseRefundedOrderTax, type ReversalOrder } from "../reversal"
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
  return { error: jest.fn() }
}

describe("ORDER_REVERSALS_METADATA_KEY", () => {
  it("names the order metadata map of refund id to reversal id", () => {
    expect(ORDER_REVERSALS_METADATA_KEY).toBe("us_sales_tax_reversals")
  })
})

describe("reverseRefundedOrderTax", () => {
  it("reverses a refund with a negative flat amount in cents", async () => {
    const { engine, createReversal } = makeEngine()

    const outcome = await reverseRefundedOrderTax({
      order: makeOrder(),
      refunds: [{ id: "re_1", amount: 12.34 }],
      engine,
      logger: makeLogger(),
    })

    expect(createReversal).toHaveBeenCalledTimes(1)
    expect(createReversal).toHaveBeenCalledWith({
      originalTransactionId: "tax_orig_1",
      reference: "refund:re_1",
      idempotencyKey: "us-sales-tax-refund-re_1",
      flatAmountCents: -1234,
    })
    expect(outcome.results).toEqual([
      { refundId: "re_1", status: "reversed", reversalId: "taxrev_refund:re_1" },
    ])
    expect(outcome.reversals).toEqual({ re_1: "taxrev_refund:re_1" })
  })

  it("converts number, string and BigNumber-like amounts exactly", async () => {
    const { engine, createReversal } = makeEngine()

    await reverseRefundedOrderTax({
      order: makeOrder(),
      refunds: [
        { id: "a", amount: 19.99 },
        { id: "b", amount: "12.34" },
        { id: "c", amount: new BigNumber(0.1) },
        { id: "d", amount: { value: "7.25", precision: 20 } },
        { id: "e", amount: 8.7 },
      ],
      engine,
      logger: makeLogger(),
    })

    expect(createReversal.mock.calls.map(([input]) => input.flatAmountCents)).toEqual([
      -1999, -1234, -10, -725, -870,
    ])
  })

  it("skips every refund when the order has no Stripe transaction", async () => {
    for (const metadata of [null, {}, { other: "x" }, { [ORDER_TRANSACTION_METADATA_KEY]: "" }]) {
      const { engine, createReversal } = makeEngine()

      const outcome = await reverseRefundedOrderTax({
        order: makeOrder(metadata),
        refunds: [
          { id: "re_1", amount: 5 },
          { id: "re_2", amount: 6 },
        ],
        engine,
        logger: makeLogger(),
      })

      expect(createReversal).not.toHaveBeenCalled()
      expect(outcome.results).toEqual([
        { refundId: "re_1", status: "skipped_no_transaction" },
        { refundId: "re_2", status: "skipped_no_transaction" },
      ])
    }
  })

  it("skips a refund that already has a reversal and keeps the map", async () => {
    const { engine, createReversal } = makeEngine()
    const order = makeOrder({
      [ORDER_TRANSACTION_METADATA_KEY]: "tax_orig_1",
      [ORDER_REVERSALS_METADATA_KEY]: { re_1: "taxrev_old" },
    })

    const outcome = await reverseRefundedOrderTax({
      order,
      refunds: [
        { id: "re_1", amount: 5 },
        { id: "re_2", amount: 6 },
      ],
      engine,
      logger: makeLogger(),
    })

    expect(createReversal).toHaveBeenCalledTimes(1)
    expect(createReversal.mock.calls[0][0].reference).toBe("refund:re_2")
    expect(outcome.results).toEqual([
      { refundId: "re_1", status: "already_reversed" },
      { refundId: "re_2", status: "reversed", reversalId: "taxrev_refund:re_2" },
    ])
    expect(outcome.reversals).toEqual({
      re_1: "taxrev_old",
      re_2: "taxrev_refund:re_2",
    })
  })

  it("skips zero and negative refund amounts", async () => {
    const { engine, createReversal } = makeEngine()

    const outcome = await reverseRefundedOrderTax({
      order: makeOrder(),
      refunds: [
        { id: "zero", amount: 0 },
        { id: "zero_string", amount: "0" },
        { id: "negative", amount: -5 },
        { id: "sub_cent", amount: 0.004 },
      ],
      engine,
      logger: makeLogger(),
    })

    expect(createReversal).not.toHaveBeenCalled()
    expect(outcome.results.map((result) => result.status)).toEqual([
      "skipped_zero_amount",
      "skipped_zero_amount",
      "skipped_zero_amount",
      "skipped_zero_amount",
    ])
    expect(outcome.reversals).toEqual({})
  })

  it("keeps going when one refund fails and logs the failure", async () => {
    const { engine, createReversal } = makeEngine()
    const logger = makeLogger()
    createReversal.mockRejectedValueOnce(new Error("stripe down"))

    const outcome = await reverseRefundedOrderTax({
      order: makeOrder(),
      refunds: [
        { id: "re_1", amount: 5 },
        { id: "re_2", amount: 6 },
      ],
      engine,
      logger,
    })

    expect(createReversal).toHaveBeenCalledTimes(2)
    expect(outcome.results).toEqual([
      { refundId: "re_1", status: "failed", message: "stripe down" },
      { refundId: "re_2", status: "reversed", reversalId: "taxrev_refund:re_2" },
    ])
    expect(outcome.reversals).toEqual({ re_2: "taxrev_refund:re_2" })
    expect(logger.error).toHaveBeenCalledTimes(1)
    expect(logger.error).toHaveBeenCalledWith(
      "[us-sales-tax] reversal failed for refund re_1 on order order_01: stripe down"
    )
  })

  it("describes a non-Error failure", async () => {
    const { engine, createReversal } = makeEngine()
    createReversal.mockRejectedValueOnce("plain text")

    const outcome = await reverseRefundedOrderTax({
      order: makeOrder(),
      refunds: [{ id: "re_1", amount: 5 }],
      engine,
      logger: makeLogger(),
    })

    expect(outcome.results).toEqual([
      { refundId: "re_1", status: "failed", message: "plain text" },
    ])
  })

  it("reverses a refund id listed twice only once", async () => {
    const { engine, createReversal } = makeEngine()

    const outcome = await reverseRefundedOrderTax({
      order: makeOrder(),
      refunds: [
        { id: "re_1", amount: 5 },
        { id: "re_1", amount: 5 },
      ],
      engine,
      logger: makeLogger(),
    })

    expect(createReversal).toHaveBeenCalledTimes(1)
    expect(outcome.results.map((result) => result.status)).toEqual([
      "reversed",
      "already_reversed",
    ])
  })

  it("does not mistake inherited object keys for already-reversed refunds", async () => {
    const { engine, createReversal } = makeEngine()

    const outcome = await reverseRefundedOrderTax({
      order: makeOrder(),
      refunds: [{ id: "constructor", amount: 5 }],
      engine,
      logger: makeLogger(),
    })

    expect(createReversal).toHaveBeenCalledTimes(1)
    expect(outcome.results[0].status).toBe("reversed")
  })

  it("returns an empty result and the existing map when there are no refunds", async () => {
    const { engine, createReversal } = makeEngine()
    const order = makeOrder({
      [ORDER_TRANSACTION_METADATA_KEY]: "tax_orig_1",
      [ORDER_REVERSALS_METADATA_KEY]: { re_9: "taxrev_9" },
    })

    const outcome = await reverseRefundedOrderTax({
      order,
      refunds: [],
      engine,
      logger: makeLogger(),
    })

    expect(createReversal).not.toHaveBeenCalled()
    expect(outcome).toEqual({ results: [], reversals: { re_9: "taxrev_9" } })
  })

  it("ignores a reversals value that is not a map of strings", async () => {
    for (const bad of ["oops", 5, ["re_1"], { re_1: 5 }, null]) {
      const { engine, createReversal } = makeEngine()

      const outcome = await reverseRefundedOrderTax({
        order: makeOrder({
          [ORDER_TRANSACTION_METADATA_KEY]: "tax_orig_1",
          [ORDER_REVERSALS_METADATA_KEY]: bad,
        }),
        refunds: [{ id: "re_1", amount: 5 }],
        engine,
        logger: makeLogger(),
      })

      expect(createReversal).toHaveBeenCalledTimes(1)
      expect(outcome.reversals).toEqual({ re_1: "taxrev_refund:re_1" })
    }
  })

  it("never mutates the order metadata or its reversals map", async () => {
    const { engine } = makeEngine()
    const reversals = { re_1: "taxrev_old" }
    const order = makeOrder({
      [ORDER_TRANSACTION_METADATA_KEY]: "tax_orig_1",
      [ORDER_REVERSALS_METADATA_KEY]: reversals,
      keep: "me",
    })
    const snapshot = JSON.parse(JSON.stringify(order))

    const outcome = await reverseRefundedOrderTax({
      order,
      refunds: [{ id: "re_2", amount: 5 }],
      engine,
      logger: makeLogger(),
    })

    expect(JSON.parse(JSON.stringify(order))).toEqual(snapshot)
    expect(outcome.reversals).not.toBe(reversals)
    expect(reversals).toEqual({ re_1: "taxrev_old" })
    expect(outcome.reversals).toEqual({ re_1: "taxrev_old", re_2: "taxrev_refund:re_2" })
  })
})
