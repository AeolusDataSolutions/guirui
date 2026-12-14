import { GET } from "../route"
import { toAdminOrderSubscriptions } from "../shape"

const subscription = {
  id: "sub_1",
  reference: "SUB-X",
  status: "active",
  frequency_interval: "week",
  frequency_value: 4,
  next_renewal_at: "2027-01-08T00:00:00.000Z",
  created_at: "2026-12-10T10:00:00.000Z",
  product_snapshot: { product_title: "Matcha", variant_title: "30 g Refill" },
}

function harness(data: unknown[][]) {
  const graph = jest.fn()
  for (const page of data) graph.mockResolvedValueOnce({ data: page })
  const json = jest.fn((body: unknown) => body)
  const req = { params: { id: "order_1" }, scope: { resolve: () => ({ graph }) } } as never
  const res = { json } as never
  return { graph, json, req, res }
}

describe("admin order subscriptions route", () => {
  it("lists every subscription linked to the order", async () => {
    const { req, res, graph, json } = harness([
      [{ subscription_id: "sub_1", order_id: "order_1" }, { subscription_id: "sub_2", order_id: "order_1" }],
      [subscription, { ...subscription, id: "sub_2", reference: "SUB-X-2", created_at: "2026-12-10T10:01:00.000Z" }],
    ])
    await GET(req, res)

    expect(graph).toHaveBeenNthCalledWith(1, expect.objectContaining({ entity: "subscription_order", filters: { order_id: "order_1" } }))
    expect(graph).toHaveBeenNthCalledWith(2, expect.objectContaining({ entity: "subscription", filters: { id: ["sub_1", "sub_2"] } }))
    expect(json).toHaveBeenCalledWith({
      subscriptions: [
        expect.objectContaining({ id: "sub_1", reference: "SUB-X", product_title: "Matcha", variant_title: "30 g Refill" }),
        expect.objectContaining({ id: "sub_2", reference: "SUB-X-2" }),
      ],
    })
  })

  it("returns an empty list for an order with no linked subscription", async () => {
    const { req, res, json } = harness([[]])
    await GET(req, res)
    expect(json).toHaveBeenCalledWith({ subscriptions: [] })
  })

  it("maps only the fields the widget needs and sorts by creation time", () => {
    const rows = toAdminOrderSubscriptions([
      { ...subscription, id: "sub_2", created_at: "2026-12-10T10:05:00.000Z" },
      subscription,
    ])
    expect(rows.map((row) => row.id)).toEqual(["sub_1", "sub_2"])
    expect(rows[0]).toEqual({
      id: "sub_1",
      reference: "SUB-X",
      status: "active",
      product_title: "Matcha",
      variant_title: "30 g Refill",
      frequency_interval: "week",
      frequency_value: 4,
      next_renewal_at: "2027-01-08T00:00:00.000Z",
      created_at: "2026-12-10T10:00:00.000Z",
    })
  })
})
