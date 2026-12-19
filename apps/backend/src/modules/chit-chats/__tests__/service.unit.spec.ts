import { MedusaError } from "@medusajs/framework/utils"
import { ChitChatsFulfillmentService, type ChitChatsApi } from "../service"
import { MISSING_CHOICE_MESSAGE } from "../label-choice"
import { config, shipment } from "./fixtures"

type Fake = ChitChatsApi & {
  calls: string[]
  states: ReturnType<typeof shipment>[]
}

/** Each getShipment returns the next state; the last one repeats. */
function fakeApi(states: ReturnType<typeof shipment>[], overrides: Partial<ChitChatsApi> = {}): Fake {
  const calls: string[] = []
  let index = 0
  return {
    calls,
    states,
    getShipment: async () => {
      calls.push("get")
      return states[Math.min(index++, states.length - 1)]
    },
    deleteShipment: async (id) => {
      calls.push(`delete ${id}`)
    },
    buy: async (id, postage) => {
      calls.push(`buy ${id} ${postage}`)
    },
    refund: async (id) => {
      calls.push(`refund ${id}`)
    },
    ...overrides,
  }
}

const bought = (extra = {}) =>
  shipment({
    status: "ready",
    carrier: "USPS",
    carrier_tracking_code: "9400",
    tracking_url: "https://track.test/9400",
    purchase_amount: "12.50",
    ...extra,
  })

const make = (api: ChitChatsApi) =>
  new ChitChatsFulfillmentService({}, { config: config(), client: api, sleep: async () => undefined, pollIntervalMs: 500, pollTimeoutMs: 2000 })

const additional = (overrides = {}) => ({
  chit_chats: {
    shipment_id: "ship_1",
    postage_type: "usps_ground",
    expected_amount: "12.50",
    items: [{ id: "item_1", quantity: 2 }],
    ...overrides,
  },
})

// Fulfillment items may be inventory items with multiplied quantities.
const items = [{ line_item_id: "item_1", quantity: 4 }]
const order = { id: "order_1", items: [{ id: "item_1", variant_sku: "GROVE-30", variant: { sku: "GROVE-30" } }] }

const create = (service: ChitChatsFulfillmentService, data = additional(), o: typeof order = order, i = items) =>
  service.createFulfillment({}, i, o, {}, data)

describe("provider identity", () => {
  it("registers as chit-chats with one option", async () => {
    expect(ChitChatsFulfillmentService.identifier).toBe("chit-chats")
    const service = make(fakeApi([shipment()]))
    expect(await service.getFulfillmentOptions()).toEqual([{ id: "chit-chats" }])
    expect(await service.canCalculate()).toBe(false)
  })
})

describe("createFulfillment", () => {
  it("refuses the stock Fulfill dialog, which sends no choice", async () => {
    const api = fakeApi([shipment()])
    await expect(create(make(api), {} as never)).rejects.toThrow(MISSING_CHOICE_MESSAGE)
    expect(api.calls).toEqual([])
  })

  it("buys, waits for ready and returns tracking with an empty label_url", async () => {
    const api = fakeApi([shipment(), shipment({ status: "postage_requested" }), bought()])
    const result = await create(make(api))
    expect(api.calls).toEqual(["get", "buy ship_1 usps_ground", "get", "get"])
    expect(result.data).toEqual({
      chit_chats_shipment_id: "ship_1",
      postage_type: "usps_ground",
      carrier: "USPS",
      amount_cad: "12.50",
    })
    expect(result.labels).toEqual([
      { tracking_number: "9400", tracking_url: "https://track.test/9400", label_url: "" },
    ])
  })

  it("refuses a quote that belongs to another order, without buying", async () => {
    const api = fakeApi([shipment({ order_id: "order_2" })])
    await expect(create(make(api))).rejects.toThrow(/different order/)
    expect(api.calls).toEqual(["get"])
  })

  it("refuses a quote that is already bought (second purchase)", async () => {
    const api = fakeApi([bought()])
    await expect(create(make(api))).rejects.toThrow(/already used/)
    expect(api.calls).toEqual(["get"])
  })

  it("refuses when the shipment SKUs or quantities differ from the items", async () => {
    await expect(create(make(fakeApi([shipment({ line_items: [{ sku_code: "OTHER", quantity: 2 }] })])))).rejects.toThrow(/does not match/)
    await expect(create(make(fakeApi([shipment({ line_items: [{ sku_code: "GROVE-30", quantity: 1 }] })])))).rejects.toThrow(/does not match/)
  })

  it("refuses when the fulfilling lines differ from the quoted lines", async () => {
    const api = fakeApi([shipment()])
    await expect(create(make(api), additional(), order, [{ line_item_id: "item_9", quantity: 2 }])).rejects.toThrow(/differ/)
    expect(api.calls).toEqual([])
  })

  it("refuses when the rate is gone or its price changed", async () => {
    await expect(create(make(fakeApi([shipment()])), additional({ postage_type: "gone" }))).rejects.toThrow(/no longer offered/)
    const api = fakeApi([shipment()])
    await expect(create(make(api), additional({ expected_amount: "11.00" }))).rejects.toThrow(/price changed from 11.00 to 12.50/)
    expect(api.calls).toEqual(["get"])
  })

  it("accepts the same price written differently", async () => {
    const api = fakeApi([shipment(), bought()])
    await expect(create(make(api), additional({ expected_amount: "12.5" }))).resolves.toBeDefined()
  })

  it("passes on a not-enough-credit error and buys nothing", async () => {
    const api = fakeApi([shipment()], {
      buy: async () => {
        throw new Error("Chit Chats: Not enough credit")
      },
    })
    await expect(create(make(api))).rejects.toThrow("Not enough credit")
    expect(api.calls).not.toContain("refund ship_1")
  })

  it("throws on postage_purchase_failed without a refund", async () => {
    const api = fakeApi([shipment(), shipment({ status: "postage_purchase_failed" })])
    await expect(create(make(api))).rejects.toThrow(/ship_1.*Nothing was charged/)
    expect(api.calls.some((call) => call.startsWith("refund"))).toBe(false)
  })

  it("requests a refund and names the shipment on a timeout", async () => {
    const api = fakeApi([shipment(), shipment({ status: "postage_requested" })])
    const failure = await create(make(api)).catch((e) => e)
    expect(failure.message).toMatch(/ship_1/)
    expect(failure.message).toMatch(/refund of Chit Chats shipment ship_1 was requested/)
    expect(api.calls).toContain("refund ship_1")
  })

  it("names the shipment when the refund fails too", async () => {
    const api = fakeApi([shipment(), shipment({ status: "postage_requested" })], {
      refund: async () => {
        throw new Error("cannot refund yet")
      },
    })
    const failure = await create(make(api)).catch((e) => e)
    expect(failure.message).toMatch(/ship_1 also failed \(cannot refund yet\)/)
  })

  it("refunds if reading the shipment fails after the buy", async () => {
    let gets = 0
    const api = fakeApi([shipment()], {
      getShipment: async () => {
        gets += 1
        if (gets === 1) {
          return shipment()
        }
        throw new Error("network down")
      },
    })
    const failure = await create(make(api)).catch((e) => e)
    expect(failure.message).toMatch(/network down/)
    expect(failure.message).toMatch(/ship_1/)
    expect(api.calls).toContain("refund ship_1")
  })

  it("carries on when the buy answer was lost but the shipment was bought", async () => {
    let gets = 0
    const api = fakeApi([], {
      getShipment: async () => (++gets === 1 ? shipment() : bought()),
      buy: async () => {
        throw new Error("timeout")
      },
    })
    await expect(create(make(api))).resolves.toBeDefined()
  })

  it("asks staff to check Chit Chats when the buy has no clear answer", async () => {
    const api = fakeApi([shipment()], {
      buy: async () => {
        throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "Chit Chats did not answer in time.")
      },
    })
    await expect(create(make(api))).rejects.toThrow(/Check shipment ship_1 in Chit Chats/)
  })

  it("gives a plain refusal without that advice", async () => {
    const api = fakeApi([shipment()], {
      buy: async () => {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "Chit Chats: Not enough available credit")
      },
    })
    await expect(create(make(api))).rejects.toThrow(/^Chit Chats: Not enough available credit$/)
  })

  it("keeps waiting while the shipment is pending", async () => {
    const api = fakeApi([shipment(), shipment({ status: "pending" }), bought()])
    await expect(create(make(api))).resolves.toBeDefined()
    expect(api.calls.filter((call) => call === "get")).toHaveLength(3)
  })

  it("stops waiting on the clock, not only on the number of tries", async () => {
    const now = jest.spyOn(Date, "now")
    let time = 0
    now.mockImplementation(() => (time += 1500))
    try {
      const api = fakeApi([shipment(), shipment({ status: "postage_requested" })])
      await expect(create(make(api))).rejects.toThrow(/in time/)
      expect(api.calls.filter((call) => call === "get").length).toBeLessThan(4)
      expect(api.calls).toContain("refund ship_1")
    } finally {
      now.mockRestore()
    }
  })
})

describe("cancelFulfillment", () => {
  const data = { chit_chats_shipment_id: "ship_1" }

  it("deletes an unpaid quote", async () => {
    const api = fakeApi([shipment()])
    await make(api).cancelFulfillment(data)
    expect(api.calls).toEqual(["get", "delete ship_1"])
  })

  it("refunds a bought label", async () => {
    const api = fakeApi([bought()])
    await make(api).cancelFulfillment(data)
    expect(api.calls).toEqual(["get", "refund ship_1"])
  })

  it.each(["canceled", "voided", "refund_requested", "refund_approved"])("accepts a shipment that is already %s", async (status) => {
    const api = fakeApi([shipment({ status })])
    await make(api).cancelFulfillment(data)
    expect(api.calls).toEqual(["get"])
  })

  it("blocks the cancel when the refund fails", async () => {
    const api = fakeApi([bought()], {
      refund: async () => {
        throw new Error("Chit Chats: cannot refund")
      },
    })
    await expect(make(api).cancelFulfillment(data)).rejects.toThrow("cannot refund")
  })

  it("does nothing for a fulfillment with no shipment", async () => {
    const api = fakeApi([])
    await make(api).cancelFulfillment({})
    expect(api.calls).toEqual([])
  })

  it("treats a shipment Chit Chats no longer has as gone", async () => {
    const api = fakeApi([], {
      getShipment: async () => {
        throw new MedusaError(MedusaError.Types.NOT_FOUND, "gone")
      },
    })
    await expect(make(api).cancelFulfillment(data)).resolves.toEqual({})
  })

  it("will not touch a purchase still in flight", async () => {
    const api = fakeApi([shipment({ status: "postage_requested" })])
    await expect(make(api).cancelFulfillment(data)).rejects.toThrow(/still buying/)
  })
})
