import type { AuthenticatedMedusaRequest, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { attachGuestCustomerToSubscriptionCart } from "../../../../../workflows/retail-subscriptions/attach-guest-customer"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { customerId, created } = await attachGuestCustomerToSubscriptionCart(req.scope, {
    cartId: req.params.id,
    callerCustomerId: (req as AuthenticatedMedusaRequest).auth_context?.actor_id,
  })
  res.json({ customer_id: customerId, created })
}
