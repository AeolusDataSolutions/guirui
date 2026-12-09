import type {
  AuthenticatedMedusaRequest,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/**
 * Medusa serves `GET /store/orders/:id` without auth and treats the order id as
 * the guest's access secret. That is fine for a signed-out confirmation page,
 * but it must not extend a signed-in shopper's reach: once a request carries a
 * customer token, the order has to belong to that customer, or the answer is
 * the same 404 as an unknown id.
 *
 * Guest orders (no `customer_id`) keep working without a token so the
 * post-checkout redirect renders. Guest links with real PII go through
 * `/store/order-links/:token`, which encrypts the order id.
 */
export const guardOrderOwner = async (
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) => {
  const orderId = req.params?.id

  if (!orderId) {
    return next()
  }

  const actorId = (req as AuthenticatedMedusaRequest).auth_context?.actor_id
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: ["id", "customer_id"],
    filters: { id: orderId },
  })

  // Unknown order: the core route answers 404 with its usual shape.
  if (!order) {
    return next()
  }

  if (order.customer_id && order.customer_id !== actorId) {
    res.status(404).json({ type: "not_found", message: "Order not found." })
    return
  }

  next()
}
