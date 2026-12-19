import { createOrderShipmentWorkflow, markOrderFulfillmentAsDeliveredWorkflow } from "@medusajs/medusa/core-flows"
import { dispatchServiceEmail } from "../../email/dispatch"
import { createChitChatsClient } from "../../modules/chit-chats/runtime"
import job from "../chit-chats-status"

jest.mock("../../email/dispatch", () => ({ dispatchServiceEmail: jest.fn().mockResolvedValue(true) }))
jest.mock("../../modules/chit-chats/runtime", () => ({ createChitChatsClient: jest.fn() }))
jest.mock("@medusajs/medusa/core-flows", () => ({
  createOrderShipmentWorkflow: jest.fn(),
  markOrderFulfillmentAsDeliveredWorkflow: jest.fn(),
}))

const fulfillment = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  shipped_at: null,
  data: { chit_chats_shipment_id: `CC-${id}` },
  items: [{ line_item_id: "line_1", quantity: 2 }],
  labels: [{ tracking_number: "T1", tracking_url: "https://chitchats.com/tracking/T1" }],
  order: { id: "order_1", display_id: 7, order_code: { code: "AB12CD" }, email: "buyer@example.com" },
  ...over,
})

const ship = jest.fn()
const deliver = jest.fn()
const getShipment = jest.fn()
const error = jest.fn()
let rows: ReturnType<typeof fulfillment>[]
let statuses: Record<string, string>
const graph = jest.fn(async ({ pagination }: any) => ({
  data: rows.slice(pagination.skip, pagination.skip + pagination.take),
}))
const container = { resolve: (key: string) => (key === "query" ? { graph } : { error }) } as any
const saved = { ...process.env }

describe("Chit Chats status check", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    process.env = { ...saved, CHIT_CHATS_CLIENT_ID: "1", CHIT_CHATS_API_TOKEN: "test", MEDUSA_BACKEND_URL: "https://api.example.com" }
    rows = [fulfillment("ful_1")]
    statuses = {}
    ship.mockResolvedValue({})
    deliver.mockResolvedValue({})
    getShipment.mockImplementation(async (id: string) => ({ status: statuses[id] ?? "ready" }))
    jest.mocked(createChitChatsClient).mockReturnValue({ getShipment } as never)
    jest.mocked(createOrderShipmentWorkflow).mockReturnValue({ run: ship } as never)
    jest.mocked(markOrderFulfillmentAsDeliveredWorkflow).mockReturnValue({ run: deliver } as never)
  })
  afterAll(() => { process.env = saved })

  it("does nothing when Chit Chats is not configured", async () => {
    delete process.env.CHIT_CHATS_API_TOKEN
    await job(container)
    expect(graph).not.toHaveBeenCalled()
  })

  it("asks only about recent open Chit Chats labels", async () => {
    await job(container)
    expect(graph.mock.calls[0][0].filters).toEqual({
      provider_id: "chit-chats_chit-chats",
      canceled_at: null,
      delivered_at: null,
      created_at: { $gte: expect.any(Date) },
    })
  })

  it("leaves a label that has not been handed over", async () => {
    await job(container)
    expect(ship).not.toHaveBeenCalled()
    expect(deliver).not.toHaveBeenCalled()
  })

  it("marks a moving parcel shipped and lets the shipping email go out", async () => {
    statuses["CC-ful_1"] = "received"
    await job(container)
    expect(ship).toHaveBeenCalledWith({
      input: {
        order_id: "order_1",
        fulfillment_id: "ful_1",
        items: [{ id: "line_1", quantity: 2 }],
        labels: [{ tracking_number: "T1", tracking_url: "https://chitchats.com/tracking/T1", label_url: "" }],
        no_notification: false,
      },
    })
    expect(deliver).not.toHaveBeenCalled()
  })

  it("does not ship again what staff already marked shipped", async () => {
    rows = [fulfillment("ful_1", { shipped_at: "2026-12-18T00:00:00Z" })]
    statuses["CC-ful_1"] = "in_transit"
    await job(container)
    expect(ship).not.toHaveBeenCalled()
  })

  it("marks a delivered parcel delivered", async () => {
    rows = [fulfillment("ful_1", { shipped_at: "2026-12-18T00:00:00Z" })]
    statuses["CC-ful_1"] = "delivered"
    await job(container)
    expect(ship).not.toHaveBeenCalled()
    expect(deliver).toHaveBeenCalledWith({ input: { orderId: "order_1", fulfillmentId: "ful_1" } })
  })

  it("skips the stale shipping email when a parcel is already delivered", async () => {
    statuses["CC-ful_1"] = "delivered"
    await job(container)
    expect(ship.mock.calls[0][0].input.no_notification).toBe(true)
    expect(deliver).toHaveBeenCalledTimes(1)
  })

  it("alerts the team about a problem and leaves the order alone", async () => {
    statuses["CC-ful_1"] = "exception"
    await job(container)
    expect(dispatchServiceEmail).toHaveBeenCalledWith({
      metricName: "Shipment Needs Attention",
      profile: { email: "hello@guiruimatcha.com" },
      properties: {
        OrderNumber: expect.stringContaining("AB12CD"),
        CustomerEmail: "buyer@example.com",
        TrackingNumber: "T1",
        TrackingURL: "https://chitchats.com/tracking/T1",
        AdminURL: "https://api.example.com/app/orders/order_1",
      },
      uniqueId: "shipment-problem-ful_1",
    }, container)
    expect(ship).not.toHaveBeenCalled()
    expect(deliver).not.toHaveBeenCalled()
  })

  it("carries on when one parcel fails", async () => {
    rows = [fulfillment("ful_1"), fulfillment("ful_2")]
    getShipment.mockRejectedValueOnce(new Error("Chit Chats could not be reached."))
    statuses["CC-ful_2"] = "in_transit"
    await job(container)
    expect(error).toHaveBeenCalledWith(expect.stringContaining("ful_1"))
    expect(ship.mock.calls.map(([call]) => call.input.fulfillment_id)).toEqual(["ful_2"])
  })

  it("reads every page", async () => {
    rows = Array.from({ length: 101 }, (_, i) => fulfillment(`ful_${i}`))
    await job(container)
    expect(getShipment).toHaveBeenCalledTimes(101)
  })
})
