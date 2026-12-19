import { createQuote, type QuoteApi } from "../quote"
import { order, parcel, shipment } from "./fixtures"

const input = { order: order(), items: [{ id: "item_1", quantity: 2 }], parcel, manufacturer: null }

function fakeApi(earlier = shipment({ id: "old" })) {
  const calls: string[] = []
  const api: QuoteApi = {
    createShipment: async () => {
      calls.push("create")
      return shipment({ id: "new", status: "incomplete" })
    },
    getShipment: async (id) => {
      calls.push(`get ${id}`)
      return earlier
    },
    deleteShipment: async (id) => {
      calls.push(`delete ${id}`)
    },
  }
  return { api, calls }
}

describe("createQuote", () => {
  it("returns the new shipment and rates cheapest first", async () => {
    const { api, calls } = fakeApi()
    const result = await createQuote(api, input)
    expect(result.shipment_id).toBe("new")
    expect(result.rates.map((rate) => rate.postage_type)).toEqual(["ups_ground", "usps_ground"])
    expect(calls).toEqual(["create"])
  })

  it("replaces an earlier unpaid quote of the same order", async () => {
    const { api, calls } = fakeApi()
    await createQuote(api, { ...input, replace_shipment_id: "old" })
    expect(calls).toEqual(["get old", "create", "delete old"])
  })

  it("refuses to replace another order's quote, and creates nothing", async () => {
    const { api, calls } = fakeApi(shipment({ id: "old", order_id: "order_2" }))
    await expect(createQuote(api, { ...input, replace_shipment_id: "old" })).rejects.toThrow(/different order/)
    expect(calls).toEqual(["get old"])
  })

  it("never deletes an earlier quote that was already bought", async () => {
    const { api, calls } = fakeApi(shipment({ id: "old", status: "ready" }))
    await createQuote(api, { ...input, replace_shipment_id: "old" })
    expect(calls).toEqual(["get old", "create"])
  })

  it("builds nothing for an order that cannot ship", async () => {
    const { api, calls } = fakeApi()
    await expect(createQuote(api, { ...input, order: order({ status: "canceled" }) })).rejects.toThrow(/canceled/)
    expect(calls).toEqual([])
  })
})
