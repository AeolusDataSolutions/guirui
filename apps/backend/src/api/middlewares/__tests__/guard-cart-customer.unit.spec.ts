import { guardCartCustomer } from "../guard-cart-customer"

const makeReq = (
  cart: { id: string; customer_id: string | null } | undefined,
  options: { actorId?: string; hasAccount?: boolean } = {},
) => {
  const graph = jest.fn(async ({ entity }: { entity: string }) => {
    if (entity === "cart") {
      return { data: cart ? [cart] : [] }
    }
    return { data: [{ id: cart?.customer_id, has_account: options.hasAccount ?? false }] }
  })
  return {
    params: { id: "cart_1" },
    ...(options.actorId ? { auth_context: { actor_id: options.actorId } } : {}),
    scope: { resolve: jest.fn().mockReturnValue({ graph }) },
  } as unknown as Parameters<typeof guardCartCustomer>[0]
}

const makeRes = () => {
  const res = { status: jest.fn(), json: jest.fn() }
  res.status.mockReturnValue(res)
  return res as unknown as Parameters<typeof guardCartCustomer>[1]
}

it("lets an anonymous checkout customer write the cart", async () => {
  const next = jest.fn()

  await guardCartCustomer(makeReq({ id: "cart_1", customer_id: "cus_guest" }), makeRes(), next)

  expect(next).toHaveBeenCalledTimes(1)
})

it("lets the registered owner write their cart", async () => {
  const next = jest.fn()

  await guardCartCustomer(
    makeReq({ id: "cart_1", customer_id: "cus_owner" }, { actorId: "cus_owner", hasAccount: true }),
    makeRes(),
    next,
  )

  expect(next).toHaveBeenCalledTimes(1)
})

it("answers 404 for another signed-in customer", async () => {
  const next = jest.fn()
  const res = makeRes()

  await guardCartCustomer(
    makeReq({ id: "cart_1", customer_id: "cus_owner" }, { actorId: "cus_other", hasAccount: true }),
    res,
    next,
  )

  expect(next).not.toHaveBeenCalled()
  expect(res.status).toHaveBeenCalledWith(404)
})

it("answers 404 for an anonymous caller once the cart belongs to an account", async () => {
  const next = jest.fn()
  const res = makeRes()

  await guardCartCustomer(
    makeReq({ id: "cart_1", customer_id: "cus_owner" }, { hasAccount: true }),
    res,
    next,
  )

  expect(next).not.toHaveBeenCalled()
  expect(res.status).toHaveBeenCalledWith(404)
})

it("defers unknown carts to the core route", async () => {
  const next = jest.fn()

  await guardCartCustomer(makeReq(undefined, { actorId: "cus_other" }), makeRes(), next)

  expect(next).toHaveBeenCalledTimes(1)
})
