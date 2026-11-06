import { FLIGHT } from "../../scripts/guirui-catalog"
import { flightCreditCode } from "../flight-credit"
import {
  flightCreditCodeFor,
  toPostPurchaseView,
  type PostPurchaseOrderInput,
} from "../post-purchase-view"

const ORIGINAL_CARRIER = process.env.SHIPPING_CARRIER

beforeEach(() => {
  process.env.SHIPPING_CARRIER = "usps"
})

afterEach(() => {
  if (ORIGINAL_CARRIER === undefined) {
    delete process.env.SHIPPING_CARRIER
  } else {
    process.env.SHIPPING_CARRIER = ORIGINAL_CARRIER
  }
})

const ORDER_ID = "order_01M6N65XK0JCSPDPR8B8J40TQE"
const flightItem = { id: "item_f", variant_sku: FLIGHT.sku }
const teaItem = { id: "item_t", variant_sku: "TEA-100G" }

function order(overrides: Partial<PostPurchaseOrderInput> = {}): PostPurchaseOrderInput {
  return {
    id: ORDER_ID,
    metadata: null,
    items: [teaItem],
    fulfillments: [],
    ...overrides,
  }
}

describe("flightCreditCodeFor", () => {
  it("returns the stored code from order metadata", () => {
    expect(
      flightCreditCodeFor(order({ metadata: { flight_credit_code: "FLIGHT-STORED1" } }))
    ).toBe("FLIGHT-STORED1")
  })

  it("falls back to the derived code when the order has a Flight item", () => {
    expect(flightCreditCodeFor(order({ items: [teaItem, flightItem] }))).toBe(
      flightCreditCode(ORDER_ID)
    )
  })

  it("returns null when there is no Flight item and no stored code", () => {
    expect(flightCreditCodeFor(order())).toBeNull()
  })

  it("ignores a blank or non-string stored code", () => {
    expect(
      flightCreditCodeFor(order({ metadata: { flight_credit_code: "  " }, items: [] }))
    ).toBeNull()
    expect(
      flightCreditCodeFor(
        order({ metadata: { flight_credit_code: 42 }, items: [flightItem] })
      )
    ).toBe(flightCreditCode(ORDER_ID))
  })

  it("skips empty item entries when looking for the Flight", () => {
    expect(flightCreditCodeFor(order({ items: [null, undefined, flightItem] }))).toBe(
      flightCreditCode(ORDER_ID)
    )
  })
})

describe("toPostPurchaseView", () => {
  it("returns the flight code and the fulfillment tracking for a Flight order", () => {
    const view = toPostPurchaseView(
      order({
        items: [flightItem],
        fulfillments: [
          {
            id: "ful_1",
            shipped_at: "2026-10-03T00:00:00.000Z",
            delivered_at: null,
            canceled_at: null,
            labels: [{ tracking_number: "9400111", tracking_url: null }],
          },
        ],
      })
    )

    expect(view.flight_credit_code).toBe("FLIGHT-C01C0CD0")
    expect(view.fulfillments).toEqual([
      {
        id: "ful_1",
        shipped_at: "2026-10-03T00:00:00.000Z",
        delivered_at: null,
        canceled_at: null,
        labels: [
          {
            tracking_number: "9400111",
            tracking_url: "https://tools.usps.com/go/TrackConfirmAction?tLabels=9400111",
          },
        ],
      },
    ])
  })

  it("passes a label's own http tracking url through unchanged", () => {
    const view = toPostPurchaseView(
      order({
        fulfillments: [
          {
            id: "ful_2",
            shipped_at: null,
            delivered_at: "2026-10-08T00:00:00.000Z",
            canceled_at: null,
            labels: [
              { tracking_number: "1Z999", tracking_url: "https://track.example.com/1Z999" },
            ],
          },
        ],
      })
    )
    expect(view.fulfillments[0].labels).toEqual([
      { tracking_number: "1Z999", tracking_url: "https://track.example.com/1Z999" },
    ])
  })

  it("gives a null tracking url when no link can be built", () => {
    delete process.env.SHIPPING_CARRIER
    const view = toPostPurchaseView(
      order({
        fulfillments: [
          {
            id: "ful_3",
            shipped_at: null,
            delivered_at: null,
            canceled_at: null,
            labels: [{ tracking_number: "XYZ", tracking_url: null }],
          },
        ],
      })
    )
    expect(view.fulfillments[0].labels).toEqual([{ tracking_number: "XYZ", tracking_url: null }])
  })

  it("maps a canceled fulfillment and drops null label entries", () => {
    const view = toPostPurchaseView(
      order({
        fulfillments: [
          {
            id: "ful_4",
            shipped_at: "2026-10-03T00:00:00.000Z",
            delivered_at: null,
            canceled_at: "2026-10-04T00:00:00.000Z",
            labels: [null],
          },
        ],
      })
    )
    expect(view.fulfillments).toEqual([
      {
        id: "ful_4",
        shipped_at: "2026-10-03T00:00:00.000Z",
        delivered_at: null,
        canceled_at: "2026-10-04T00:00:00.000Z",
        labels: [],
      },
    ])
  })

  it("returns no fulfillments and a null code for a plain order", () => {
    expect(toPostPurchaseView(order())).toEqual({
      flight_credit_code: null,
      fulfillments: [],
    })
  })

  it("never carries email, address, payment or metadata into the view", () => {
    const leaky = {
      ...order({ items: [flightItem], metadata: { flight_credit_code: "FLIGHT-X", note: "private" } }),
      email: "ada@example.com",
      shipping_address: { address_1: "12 Secret St" },
      payment_collections: [{ id: "paycol_1", amount: 99 }],
      customer_id: "cus_1",
    } as PostPurchaseOrderInput
    const serialized = JSON.stringify(toPostPurchaseView(leaky))

    for (const secret of ["ada@example.com", "12 Secret St", "paycol_1", "cus_1", "private", "amount"]) {
      expect(serialized).not.toContain(secret)
    }
    expect(Object.keys(toPostPurchaseView(leaky)).sort()).toEqual(["flight_credit_code", "fulfillments"])
  })
})
