import { guardOrderOwner } from "../guard-order-owner"

const makeReq = (order: { id: string; customer_id: string | null } | undefined, actorId?: string) => {
  const graph = jest.fn().mockResolvedValue({ data: order ? [order] : [] })
  return {
    params: { id: "order_1" },
    ...(actorId ? { auth_context: { actor_id: actorId } } : {}),
    scope: { resolve: jest.fn().mockReturnValue({ graph }) },
  } as unknown as Parameters<typeof guardOrderOwner>[0]
}

const makeRes = () => {
  const res = { status: jest.fn(), json: jest.fn() }
  res.status.mockReturnValue(res)
  return res as unknown as Parameters<typeof guardOrderOwner>[1]
}

it("lets the owning customer read their order", async () => {
  const next = jest.fn()

  await guardOrderOwner(makeReq({ id: "order_1", customer_id: "cus_owner" }, "cus_owner"), makeRes(), next)

  expect(next).toHaveBeenCalledTimes(1)
})

it("answers 404 when a signed-in customer reads someone else's order", async () => {
  const next = jest.fn()
  const res = makeRes()

  await guardOrderOwner(makeReq({ id: "order_1", customer_id: "cus_owner" }, "cus_other"), res, next)

  expect(next).not.toHaveBeenCalled()
  expect(res.status).toHaveBeenCalledWith(404)
  expect(res.json).toHaveBeenCalledWith({ type: "not_found", message: "Order not found." })
})

it("answers 404 when an anonymous caller reads a customer's order", async () => {
  const next = jest.fn()
  const res = makeRes()

  await guardOrderOwner(makeReq({ id: "order_1", customer_id: "cus_owner" }), res, next)

  expect(next).not.toHaveBeenCalled()
  expect(res.status).toHaveBeenCalledWith(404)
})

it("keeps the signed-out confirmation redirect working for guest orders", async () => {
  const next = jest.fn()

  await guardOrderOwner(makeReq({ id: "order_1", customer_id: null }), makeRes(), next)

  expect(next).toHaveBeenCalledTimes(1)
})

it("defers unknown orders to the core route", async () => {
  const next = jest.fn()

  await guardOrderOwner(makeReq(undefined, "cus_other"), makeRes(), next)

  expect(next).toHaveBeenCalledTimes(1)
})
