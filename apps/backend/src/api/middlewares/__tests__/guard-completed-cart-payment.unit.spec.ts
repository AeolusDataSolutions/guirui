import { MedusaError } from "@medusajs/framework/utils"
import { guardCompletedCartPayment } from "../guard-completed-cart-payment"

const makeReq = (cart: { id: string; completed_at: string | null } | undefined) => {
  const graph = jest.fn().mockResolvedValue({ data: cart ? [cart] : [] })
  return {
    body: { cart_id: "cart_1" },
    scope: { resolve: jest.fn().mockReturnValue({ graph }) },
  } as unknown as Parameters<typeof guardCompletedCartPayment>[0]
}

it("lets an open cart start a payment", async () => {
  const next = jest.fn()

  await guardCompletedCartPayment(makeReq({ id: "cart_1", completed_at: null }), {} as never, next)

  expect(next).toHaveBeenCalledTimes(1)
})

it("rejects a completed cart with a conflict", async () => {
  const next = jest.fn()

  await expect(
    guardCompletedCartPayment(
      makeReq({ id: "cart_1", completed_at: "2026-12-09T22:49:58.836Z" }),
      {} as never,
      next,
    ),
  ).rejects.toMatchObject({ type: MedusaError.Types.CONFLICT })

  expect(next).not.toHaveBeenCalled()
})

it("does not query when the body carries no cart id", async () => {
  const next = jest.fn()
  const req = makeReq(undefined)
  ;(req as unknown as { body: Record<string, unknown> }).body = {}

  await guardCompletedCartPayment(req, {} as never, next)

  expect(next).toHaveBeenCalledTimes(1)
  expect(req.scope.resolve).not.toHaveBeenCalled()
})
