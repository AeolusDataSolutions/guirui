import type {
  AuthenticatedMedusaRequest,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { isCartWriteAllowed } from "../../utils/cart-ownership-guard"

/**
 * Blocks writes to a cart that belongs to a different customer. Guests keep
 * working: a cart with no `customer_id` stays reachable by whoever holds its id.
 * Runs behind `authenticate(..., { allowUnauthenticated: true })`, so a missing
 * or unreadable token simply leaves `auth_context` unset and the cart is only
 * writable while it is still a guest cart.
 */
export const guardCartCustomer = async (
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) => {
  const cartId = req.params?.id

  if (!cartId) {
    return next()
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [cart],
  } = await query.graph({
    entity: "cart",
    fields: ["id", "customer_id"],
    filters: { id: cartId },
  })

  // A missing cart is left to the core route, which answers 404 on its own.
  if (!cart) {
    return next()
  }

  const actorId = (req as AuthenticatedMedusaRequest).auth_context?.actor_id

  if (!isCartWriteAllowed({ cartCustomerId: cart.customer_id, actorId })) {
    res.status(404).json({ type: "not_found", message: "Cart not found." })
    return
  }

  next()
}
