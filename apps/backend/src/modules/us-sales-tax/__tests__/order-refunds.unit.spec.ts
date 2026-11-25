import { BigNumber } from "@medusajs/framework/utils"
import { refundsFromOrder } from "../order-refunds"

describe("refundsFromOrder", () => {
  it("flattens refunds across every payment of every payment collection", () => {
    const refunds = refundsFromOrder({
      payment_collections: [
        {
          payments: [
            { id: "pay_1", refunds: [{ id: "re_1", amount: 5 }, { id: "re_2", amount: 6 }] },
            { id: "pay_2", refunds: [{ id: "re_3", amount: "7.5" }] },
          ],
        },
        { payments: [{ id: "pay_3", refunds: [{ id: "re_4", amount: 1 }] }] },
      ],
    })

    expect(refunds).toEqual([
      { id: "re_1", amount: 5 },
      { id: "re_2", amount: 6 },
      { id: "re_3", amount: "7.5" },
      { id: "re_4", amount: 1 },
    ])
  })

  it("keeps only the id and amount, and passes BigNumber-like amounts through", () => {
    const amount = new BigNumber(12.34)

    const refunds = refundsFromOrder({
      payment_collections: [
        {
          payments: [
            {
              id: "pay_1",
              refunds: [{ id: "re_1", amount, raw_amount: { value: "12.34" }, note: "x" }],
            },
          ],
        },
      ],
    })

    expect(refunds).toEqual([{ id: "re_1", amount }])
  })

  it("drops null entries at every level and tolerates missing arrays", () => {
    expect(
      refundsFromOrder({
        payment_collections: [
          null,
          { payments: null },
          { payments: [null, { id: "pay_1", refunds: null }, { id: "pay_2" }] },
          { payments: [{ id: "pay_3", refunds: [null, { id: "re_1", amount: 5 }] }] },
        ],
      })
    ).toEqual([{ id: "re_1", amount: 5 }])
  })

  it("returns an empty list for an order with no payments or refunds", () => {
    expect(refundsFromOrder(null)).toEqual([])
    expect(refundsFromOrder(undefined)).toEqual([])
    expect(refundsFromOrder({})).toEqual([])
    expect(refundsFromOrder({ payment_collections: [] })).toEqual([])
    expect(refundsFromOrder({ payment_collections: [{ payments: [{ id: "p", refunds: [] }] }] })).toEqual([])
  })

  it("does not mutate the order", () => {
    const order = {
      payment_collections: [{ payments: [{ id: "pay_1", refunds: [{ id: "re_1", amount: 5 }] }] }],
    }
    const snapshot = JSON.parse(JSON.stringify(order))
    refundsFromOrder(order)
    expect(order).toEqual(snapshot)
  })
})
