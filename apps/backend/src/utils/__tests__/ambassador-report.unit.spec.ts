import { toNumber, toReportOrder } from "../ambassador-report"

describe("toNumber", () => {
  it("reads numbers, numeric strings and BigNumber-like values", () => {
    expect(toNumber(12.5)).toBe(12.5)
    expect(toNumber("12.5")).toBe(12.5)
    expect(toNumber({ value: "12.5" })).toBe(12.5)
    expect(toNumber({ numeric_: 12.5, value: "1" })).toBe(12.5)
    expect(toNumber(null)).toBe(0)
    expect(toNumber(undefined)).toBe(0)
    expect(toNumber("abc")).toBe(0)
  })
})

describe("toReportOrder", () => {
  const raw = {
    id: "order_1",
    display_id: 12,
    email: "friend@example.com",
    created_at: "2026-10-01T00:00:00.000Z",
    currency_code: "usd",
    total: { value: "101" },
    tax_total: 6,
    sales_channel: { metadata: { handle: "wholesale" } },
    fulfillments: [null, { shipped_at: "2026-10-02T00:00:00.000Z", delivered_at: null }],
    items: [
      {
        quantity: 2,
        subtotal: "100",
        discount_total: 15,
        detail: { return_requested_quantity: 1, return_received_quantity: 0 },
        adjustments: [{ code: "MEIQI15", promotion_id: "promo_1" }, null],
      },
      { quantity: 1, subtotal: 40, discount_total: 6, detail: null, adjustments: [] },
    ],
    payment_collections: [
      { payments: [{ refunds: [{ amount: 10 }, { amount: { value: "5" } }] }, null] },
      null,
    ],
  }

  it("flattens the Medusa shape", () => {
    expect(toReportOrder(raw)).toEqual({
      id: "order_1",
      display_id: 12,
      email: "friend@example.com",
      created_at: "2026-10-01T00:00:00.000Z",
      canceled_at: undefined,
      status: undefined,
      currency_code: "usd",
      is_wholesale: true,
      adjustment_codes: ["MEIQI15"],
      adjustment_promotion_ids: ["promo_1"],
      fulfillments: [{ shipped_at: "2026-10-02T00:00:00.000Z", delivered_at: null }],
      items: [
        { quantity: 2, subtotal: 100, discount_total: 15, returned_quantity: 1 },
        { quantity: 1, subtotal: 40, discount_total: 6, returned_quantity: 0 },
      ],
      refunded_total: 15,
      total: 101,
      tax_total: 6,
    })
  })

  it("treats a retail or missing channel as not wholesale and copes with empty relations", () => {
    const order = toReportOrder({ id: "o", currency_code: "cad", sales_channel: null })
    expect(order).toMatchObject({
      is_wholesale: false,
      adjustment_codes: [],
      fulfillments: [],
      items: [],
      refunded_total: 0,
      display_id: null,
      email: null,
    })
  })
})
