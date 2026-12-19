import { validateAndTransformBody } from "@medusajs/framework/http"
import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  MiddlewareRoute,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { AdminChitChatsBuy, AdminChitChatsQuote } from "./[id]/chit-chats/validators"
import {
  decideFulfillment,
  type FulfillmentOrder,
} from "../../../utils/wholesale-gate"

/**
 * Refuses to create a fulfillment for a Wholesale-channel order whose payment
 * has not been captured. Pay-upfront means nothing ships until paid.
 */
const guardWholesaleFulfillment = async (
  req: MedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction,
) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "sales_channel.id",
      "sales_channel.metadata",
      "payment_collections.status",
      "total",
    ],
    filters: { id: req.params.id },
  })

  if (order) {
    const decision = decideFulfillment(order as FulfillmentOrder)
    if (!decision.allowed) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, decision.message)
    }
  }
  next()
}

export const adminOrdersMiddlewares: MiddlewareRoute[] = [
  {
    method: ["POST"],
    matcher: "/admin/orders/:id/fulfillments",
    middlewares: [guardWholesaleFulfillment],
  },
  // Buying a label starts a fulfillment too, so the unpaid-wholesale guard
  // applies to quotes and labels as well.
  {
    method: ["POST"],
    matcher: "/admin/orders/:id/chit-chats/quotes",
    middlewares: [guardWholesaleFulfillment, validateAndTransformBody(AdminChitChatsQuote)],
  },
  {
    method: ["POST"],
    matcher: "/admin/orders/:id/chit-chats/labels",
    middlewares: [guardWholesaleFulfillment, validateAndTransformBody(AdminChitChatsBuy)],
  },
]
