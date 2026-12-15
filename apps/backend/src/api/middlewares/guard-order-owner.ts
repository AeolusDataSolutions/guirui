import type {
  AuthenticatedMedusaRequest,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { isOrderReadAllowed } from "../../utils/order-ownership-guard"

/**
 * A signed-in shopper must not read someone else's order just by holding its
 * id. Guest orders (anonymous customer, `has_account` false) keep the id as
 * their access secret so the post-checkout redirect and guest links work;
 * guest links with PII go through `/store/order-links/:token` instead.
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

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: ["id", "customer_id", "sales_channel_id"],
    filters: { id: orderId },
  })

  // Unknown order: the core route answers 404 with its usual shape.
  if (!order) {
    return next()
  }

  // Isolate retail and wholesale portals: an order created on another sales
  // channel is invisible through this portal's publishable key.
  const allowedChannels = (req as MedusaStoreRequest).publishable_key_context
    ?.sales_channel_ids
  if (
    allowedChannels?.length &&
    order.sales_channel_id &&
    !allowedChannels.includes(order.sales_channel_id)
  ) {
    res.status(404).json({ type: "not_found", message: "Order not found." })
    return
  }

  let customerHasAccount = false

  if (order.customer_id) {
    const {
      data: [customer],
    } = await query.graph({
      entity: "customer",
      fields: ["id", "has_account"],
      filters: { id: order.customer_id },
    })
    customerHasAccount = Boolean(customer?.has_account)
  }

  const actorId = (req as AuthenticatedMedusaRequest).auth_context?.actor_id

  if (!isOrderReadAllowed({ orderCustomerId: order.customer_id, customerHasAccount, actorId })) {
    res.status(404).json({ type: "not_found", message: "Order not found." })
    return
  }

  next()
}
