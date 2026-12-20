import { autoBuyChitChatsLabel, type AutoBuyDeps } from "../auto-buy-chit-chats-label"

jest.mock("@medusajs/medusa/core-flows", () => ({}))
jest.mock("../buy-chit-chats-label", () => ({ buyChitChatsLabelWorkflow: jest.fn() }))
jest.mock("../quote-chit-chats-shipment", () => ({ quoteChitChatsShipmentWorkflow: jest.fn() }))
jest.mock("../../../email/dispatch", () => ({ dispatchServiceEmail: jest.fn() }))
jest.mock("../../../modules/chit-chats/runtime", () => ({ createChitChatsClient: jest.fn() }))

const variant = {
  sku: "GROVE-30",
  weight: 100,
  length: 10,
  width: 8,
  height: 5,
  product: { title: "Grove", shipping_profile: { id: "sp_1" }, metadata: {} },
}

const line = (over: Record<string, unknown> = {}) => ({
  id: "item_1",
  title: "Grove",
  quantity: 2,
  unit_price: 20,
  subtotal: 40,
  discount_subtotal: 0,
  requires_shipping: true,
  detail: { fulfilled_quantity: 0 },
  variant,
  ...over,
})

const order = (over: Record<string, unknown> = {}) => ({
  id: "order_1",
  display_id: 7,
  order_code: { code: "AB12CD" },
  status: "pending",
  currency_code: "usd",
  email: "buyer@example.com",
  total: 40,
  sales_channel: { id: "sc_1", metadata: {} },
  payment_collections: [{ status: "completed" }],
  shipping_address: { country_code: "us" },
  items: [line()],
  fulfillments: [],
  ...over,
})

const rates = [
  { postage_type: "ups_ground", description: "", delivery_time: "", tracking: "", amount_cad: "9.10", tariff_cad: null },
  { postage_type: "usps_ground", description: "", delivery_time: "", tracking: "", amount_cad: "12.50", tariff_cad: null },
]

let current: any
let deps: AutoBuyDeps & Record<string, jest.Mock | any>
const make = (over: Partial<AutoBuyDeps> = {}): AutoBuyDeps => ({
  enabled: true,
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
  loadOrder: jest.fn(async () => current),
  quote: jest.fn(async () => ({ shipment_id: "ship_1", rates })),
  deleteQuote: jest.fn(async () => undefined),
  buy: jest.fn(async () => ({ id: "ful_1" })),
  alert: jest.fn(async () => undefined),
  ...over,
})

beforeEach(() => {
  current = order()
  deps = make() as any
})

describe("autoBuyChitChatsLabel", () => {
  it("quotes the whole unfulfilled order and buys the cheapest rate", async () => {
    const outcome = await autoBuyChitChatsLabel("order_1", deps)
    expect(outcome).toEqual({ status: "bought", fulfillment_id: "ful_1", shipment_id: "ship_1" })
    expect(deps.quote).toHaveBeenCalledWith({
      order_id: "order_1",
      items: [{ id: "item_1", quantity: 2 }],
      parcel: { package_type: "parcel", weight_g: 300, length_cm: 10, width_cm: 8, height_cm: 10 },
    })
    expect(deps.buy).toHaveBeenCalledWith({
      order_id: "order_1",
      shipment_id: "ship_1",
      postage_type: "ups_ground",
      expected_amount: "9.10",
      items: [{ id: "item_1", quantity: 2 }],
    })
    expect(deps.alert).not.toHaveBeenCalled()
  })

  it("packs only what is still unfulfilled", async () => {
    current = order({ items: [line({ detail: { fulfilled_quantity: 1 } }), line({ id: "item_2", detail: { fulfilled_quantity: 2 } })] })
    await autoBuyChitChatsLabel("order_1", deps)
    expect(deps.quote).toHaveBeenCalledWith(expect.objectContaining({ items: [{ id: "item_1", quantity: 1 }] }))
  })

  it("uses product dimensions when the variant has none", async () => {
    current = order({
      items: [line({ variant: { ...variant, weight: null, length: null, width: null, height: null, product: { ...variant.product, weight: 50, length: 4, width: 3, height: 2 } } })],
    })
    await autoBuyChitChatsLabel("order_1", deps)
    expect(deps.quote).toHaveBeenCalledWith(
      expect.objectContaining({ parcel: { package_type: "parcel", weight_g: 200, length_cm: 4, width_cm: 3, height_cm: 4 } }),
    )
  })

  describe("skips quietly", () => {
    const skipped = async (reason: RegExp) => {
      const outcome = await autoBuyChitChatsLabel("order_1", deps)
      expect(outcome).toEqual({ status: "skipped", reason: expect.stringMatching(reason) })
      expect(deps.quote).not.toHaveBeenCalled()
      expect(deps.buy).not.toHaveBeenCalled()
      expect(deps.alert).not.toHaveBeenCalled()
    }

    it("when automatic labels are off", async () => {
      deps = make({ enabled: false }) as any
      await skipped(/off/)
      expect(deps.loadOrder).not.toHaveBeenCalled()
    })

    it("when the order ships outside the US and Canada", async () => {
      current = order({ shipping_address: { country_code: "gb" } })
      await skipped(/outside/)
    })

    it("when the order is canceled", async () => {
      current = order({ status: "canceled" })
      await skipped(/canceled/)
    })

    it("for an unpaid wholesale order", async () => {
      current = order({
        sales_channel: { id: "sc_w", metadata: { handle: "wholesale" } },
        payment_collections: [{ status: "not_paid" }],
      })
      await skipped(/unpaid wholesale/)
    })

    it("when a live Chit Chats label exists (event redelivery)", async () => {
      current = order({ fulfillments: [{ id: "ful_1", provider_id: "chit-chats_chit-chats", canceled_at: null }] })
      await skipped(/already has/)
    })

    it("when nothing is left to ship", async () => {
      current = order({ items: [line({ detail: { fulfilled_quantity: 2 } }), line({ id: "item_2", requires_shipping: false })] })
      await skipped(/nothing is left/)
    })
  })

  it("buys again once the earlier label was canceled", async () => {
    current = order({ fulfillments: [{ id: "ful_0", provider_id: "chit-chats_chit-chats", canceled_at: "2026-12-19" }] })
    expect((await autoBuyChitChatsLabel("order_1", deps)).status).toBe("bought")
  })

  it("buys for a captured wholesale order", async () => {
    current = order({ sales_channel: { id: "sc_w", metadata: { handle: "wholesale" } } })
    expect((await autoBuyChitChatsLabel("order_1", deps)).status).toBe("bought")
  })

  describe("failures", () => {
    const failed = async (reason: RegExp) => {
      const outcome = await autoBuyChitChatsLabel("order_1", deps)
      expect(outcome).toEqual({ status: "failed", reason: expect.stringMatching(reason) })
      expect(deps.alert).toHaveBeenCalledTimes(1)
      expect(deps.alert).toHaveBeenCalledWith(
        expect.objectContaining({ id: "order_1", display_id: 7, email: "buyer@example.com" }),
        expect.stringMatching(reason),
      )
      expect(deps.logger.error).toHaveBeenCalledWith(expect.stringMatching(/#7.*/))
      expect(deps.buy).not.toHaveBeenCalled()
    }

    it("alerts and never quotes when a product has no dimensions", async () => {
      current = order({ items: [line({ variant: { ...variant, height: null } })] })
      await failed(/Grove has no height/)
      expect(deps.quote).not.toHaveBeenCalled()
      expect(deps.deleteQuote).not.toHaveBeenCalled()
    })

    it("alerts when Chit Chats refuses the quote", async () => {
      deps = make({ quote: jest.fn(async () => { throw new Error("customs error") }) }) as any
      await failed(/customs error/)
    })

    it("deletes the quote when there is no usable rate", async () => {
      deps = make({ quote: jest.fn(async () => ({ shipment_id: "ship_9", rates: [] })) }) as any
      await failed(/no usable rate/)
      expect(deps.deleteQuote).toHaveBeenCalledWith("ship_9")
    })

    it("deletes the quote and alerts when the purchase fails", async () => {
      deps = make({ buy: jest.fn(async () => { throw new Error("price changed") }) }) as any
      const outcome = await autoBuyChitChatsLabel("order_1", deps)
      expect(outcome).toEqual({ status: "failed", reason: "price changed" })
      expect(deps.deleteQuote).toHaveBeenCalledWith("ship_1")
      expect(deps.alert).toHaveBeenCalledTimes(1)
    })

    it("does not throw when the quote cleanup or the alert fails", async () => {
      deps = make({
        buy: jest.fn(async () => { throw new Error("boom") }),
        deleteQuote: jest.fn(async () => { throw new Error("gone") }),
        alert: jest.fn(async () => { throw new Error("smtp down") }),
      }) as any
      await expect(autoBuyChitChatsLabel("order_1", deps)).resolves.toEqual({ status: "failed", reason: "boom" })
      expect(deps.logger.error).toHaveBeenCalledWith(expect.stringContaining("smtp down"))
    })

    it("does not throw when the order cannot be loaded", async () => {
      deps = make({ loadOrder: jest.fn(async () => { throw new Error("db down") }) }) as any
      await expect(autoBuyChitChatsLabel("order_1", deps)).resolves.toEqual({ status: "failed", reason: "db down" })
      expect(deps.alert).not.toHaveBeenCalled()
    })

    it("treats a lost race as done: another run bought the label meanwhile", async () => {
      const loads = [order(), order({ fulfillments: [{ provider_id: "chit-chats_chit-chats", canceled_at: null }] })]
      deps = make({
        loadOrder: jest.fn(async () => loads.shift() ?? loads[0]),
        buy: jest.fn(async () => { throw new Error("Only 0 of Grove is left to ship, not 2.") }),
      }) as any
      const outcome = await autoBuyChitChatsLabel("order_1", deps)
      expect(outcome.status).toBe("skipped")
      expect(deps.deleteQuote).toHaveBeenCalledWith("ship_1")
      expect(deps.alert).not.toHaveBeenCalled()
    })
  })
})
