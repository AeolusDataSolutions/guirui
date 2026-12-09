import { guardCartCustomer } from "../guard-cart-customer"

const makeReq = (cart: { id: string; customer_id: string | null } | undefined, actorId?: string) => {
  const graph = jest.fn().mockResolvedValue({ data: cart ? [cart] : [] })
  return {
    params: { id: "cart_1" },
    ...(actorId ? { auth_context: { actor_id: actorId } } : {}),
    scope: { resolve: jest.fn().mockReturnValue({ graph }) },
  } as unknown as Parameters<typeof guardCartCustomer>[0]
}

const makeRes = () => {
  const res = { status: jest.fn(), json: jest.fn() }
  res.status.mockReturnValue(res)
  return res as unknown as Parameters<typeof guardCartCustomer>[1]
}

it("lets a guest write a cart that has no customer", async () => {
  const next = jest.fn()
  const res = makeRes()

  await guardCartCustomer(makeReq({ id: "cart_1", customer_id: null }), res, next)

  expect(next).toHaveBeenCalledTimes(1)
  expect(res.status).not.toHaveBeenCalled()
})

it("lets the owner write their cart", async () => {
  const next = jest.fn()

  await guardCartCustomer(makeReq({ id: "cart_1", customer_id: "cus_owner" }, "cus_owner"), makeRes(), next)

  expect(next).toHaveBeenCalledTimes(1)
})

it("answers 404 for another signed-in customer", async () => {
  const next = jest.fn()
  const res = makeRes()

  await guardCartCustomer(makeReq({ id: "cart_1", customer_id: "cus_owner" }, "cus_other"), res, next)

  expect(next).not.toHaveBeenCalled()
  expect(res.status).toHaveBeenCalledWith(404)
})

it("answers 404 for an anonymous caller once the cart has a customer", async () => {
  const next = jest.fn()
  const res = makeRes()

  await guardCartCustomer(makeReq({ id: "cart_1", customer_id: "cus_owner" }), res, next)

  expect(next).not.toHaveBeenCalled()
  expect(res.status).toHaveBeenCalledWith(404)
})

it("defers unknown carts to the core route", async () => {
  const next = jest.fn()

  await guardCartCustomer(makeReq(undefined, "cus_other"), makeRes(), next)

  expect(next).toHaveBeenCalledTimes(1)
})
