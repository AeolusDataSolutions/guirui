import type {
  AuthenticatedMedusaRequest,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { isCartWriteAllowed } from "../../utils/cart-ownership-guard"

/**
 * Blocks writes to a cart that belongs to a different registered customer.
 * Guest checkouts keep working: Medusa stores the checkout email as an
 * anonymous customer (`has_account` false), and for those the cart id remains
 * the capability. Runs behind `authenticate(..., { allowUnauthenticated: true })`
 * so a missing token simply leaves `auth_context` unset.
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

  let customerHasAccount = false

  if (cart.customer_id) {
    const {
      data: [customer],
    } = await query.graph({
      entity: "customer",
      fields: ["id", "has_account"],
      filters: { id: cart.customer_id },
    })
    customerHasAccount = Boolean(customer?.has_account)
  }

  const actorId = (req as AuthenticatedMedusaRequest).auth_context?.actor_id

  if (!isCartWriteAllowed({ cartCustomerId: cart.customer_id, customerHasAccount, actorId })) {
    res.status(404).json({ type: "not_found", message: "Cart not found." })
    return
  }

  next()
}
