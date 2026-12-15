import { guardOrderOwner } from "../guard-order-owner"

const makeReq = (
  order: { id: string; customer_id: string | null; sales_channel_id?: string | null } | undefined,
  options: { actorId?: string; hasAccount?: boolean; salesChannelIds?: string[] } = {},
) => {
  const graph = jest.fn(async ({ entity }: { entity: string }) => {
    if (entity === "order") {
      return { data: order ? [order] : [] }
    }
    return { data: [{ id: order?.customer_id, has_account: options.hasAccount ?? false }] }
  })
  return {
    params: { id: "order_1" },
    ...(options.actorId ? { auth_context: { actor_id: options.actorId } } : {}),
    ...(options.salesChannelIds
      ? { publishable_key_context: { sales_channel_ids: options.salesChannelIds } }
      : {}),
    scope: { resolve: jest.fn().mockReturnValue({ graph }) },
  } as unknown as Parameters<typeof guardOrderOwner>[0]
}

const makeRes = () => {
  const res = { status: jest.fn(), json: jest.fn() }
  res.status.mockReturnValue(res)
  return res as unknown as Parameters<typeof guardOrderOwner>[1]
}

it("lets the owning registered customer read their order", async () => {
  const next = jest.fn()

  await guardOrderOwner(
    makeReq({ id: "order_1", customer_id: "cus_owner" }, { actorId: "cus_owner", hasAccount: true }),
    makeRes(),
    next,
  )

  expect(next).toHaveBeenCalledTimes(1)
})

it("answers 404 when a registered customer reads someone else's order", async () => {
  const next = jest.fn()
  const res = makeRes()

  await guardOrderOwner(
    makeReq({ id: "order_1", customer_id: "cus_owner" }, { actorId: "cus_other", hasAccount: true }),
    res,
    next,
  )

  expect(next).not.toHaveBeenCalled()
  expect(res.status).toHaveBeenCalledWith(404)
  expect(res.json).toHaveBeenCalledWith({ type: "not_found", message: "Order not found." })
})

it("answers 404 when a signed-out caller reads an account-backed order", async () => {
  const next = jest.fn()
  const res = makeRes()

  await guardOrderOwner(makeReq({ id: "order_1", customer_id: "cus_owner" }, { hasAccount: true }), res, next)

  expect(next).not.toHaveBeenCalled()
  expect(res.status).toHaveBeenCalledWith(404)
})

it("keeps the signed-out confirmation redirect working for guest orders", async () => {
  const next = jest.fn()

  await guardOrderOwner(makeReq({ id: "order_1", customer_id: "cus_guest" }), makeRes(), next)

  expect(next).toHaveBeenCalledTimes(1)
})

it("defers unknown orders to the core route", async () => {
  const next = jest.fn()

  await guardOrderOwner(makeReq(undefined, { actorId: "cus_other" }), makeRes(), next)

  expect(next).toHaveBeenCalledTimes(1)
})

it("answers 404 when an order belongs to a different sales channel than the publishable key", async () => {
  const next = jest.fn()
  const res = makeRes()

  await guardOrderOwner(
    makeReq(
      { id: "order_1", customer_id: "cus_owner", sales_channel_id: "sc_retail" },
      { actorId: "cus_owner", hasAccount: true, salesChannelIds: ["sc_wholesale"] },
    ),
    res,
    next,
  )

  expect(next).not.toHaveBeenCalled()
  expect(res.status).toHaveBeenCalledWith(404)
  expect(res.json).toHaveBeenCalledWith({ type: "not_found", message: "Order not found." })
})

it("allows reading an order when its sales channel matches the publishable key", async () => {
  const next = jest.fn()

  await guardOrderOwner(
    makeReq(
      { id: "order_1", customer_id: "cus_owner", sales_channel_id: "sc_wholesale" },
      { actorId: "cus_owner", hasAccount: true, salesChannelIds: ["sc_wholesale"] },
    ),
    makeRes(),
    next,
  )

  expect(next).toHaveBeenCalledTimes(1)
})
