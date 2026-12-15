import { scopeOrdersBySalesChannel } from "../scope-orders-by-sales-channel"

const makeReq = (options: {
  salesChannelIds?: string[]
  filterableFields?: Record<string, unknown>
} = {}) =>
  ({
    ...(options.salesChannelIds
      ? { publishable_key_context: { sales_channel_ids: options.salesChannelIds } }
      : {}),
    ...(options.filterableFields ? { filterableFields: options.filterableFields } : {}),
  }) as unknown as Parameters<typeof scopeOrdersBySalesChannel>[0]

const makeRes = () => ({}) as unknown as Parameters<typeof scopeOrdersBySalesChannel>[1]

describe("scopeOrdersBySalesChannel", () => {
  it("scopes filterableFields to the publishable key sales channels", () => {
    const req = makeReq({
      salesChannelIds: ["sc_wholesale"],
      filterableFields: { status: "completed" },
    })
    const next = jest.fn()

    scopeOrdersBySalesChannel(req, makeRes(), next)

    expect(req.filterableFields).toEqual({
      status: "completed",
      sales_channel_id: ["sc_wholesale"],
    })
    expect(next).toHaveBeenCalledTimes(1)
  })

  it("overrides any caller-supplied sales_channel_id filter", () => {
    const req = makeReq({
      salesChannelIds: ["sc_retail"],
      filterableFields: { sales_channel_id: "sc_wholesale" },
    })
    const next = jest.fn()

    scopeOrdersBySalesChannel(req, makeRes(), next)

    expect(req.filterableFields).toEqual({
      sales_channel_id: ["sc_retail"],
    })
    expect(next).toHaveBeenCalledTimes(1)
  })

  it("leaves filterableFields untouched when no publishable key sales channels exist", () => {
    const req = makeReq({ filterableFields: { status: "completed" } })
    const next = jest.fn()

    scopeOrdersBySalesChannel(req, makeRes(), next)

    expect(req.filterableFields).toEqual({ status: "completed" })
    expect(next).toHaveBeenCalledTimes(1)
  })
})
