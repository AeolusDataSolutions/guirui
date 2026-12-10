import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

/**
 * A completed cart can never be paid again, so creating a payment collection
 * for it only leaves a dangling collection in the database. Reject it up front
 * instead of answering 200 and letting the client think there is something to
 * pay.
 */
export const guardCompletedCartPayment = async (
  req: MedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction,
) => {
  const cartId = (req.body as { cart_id?: string } | undefined)?.cart_id

  if (!cartId) {
    return next()
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [cart],
  } = await query.graph({
    entity: "cart",
    fields: ["id", "completed_at"],
    filters: { id: cartId },
  })

  if (cart?.completed_at) {
    throw new MedusaError(
      MedusaError.Types.CONFLICT,
      "This cart has already been completed and cannot be paid again.",
    )
  }

  next()
}
