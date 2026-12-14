import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { initiateSubscriptionPaymentSession } from "../../../../../workflows/retail-subscriptions/subscription-payment-session"
import type { StoreSubscriptionPaymentSessionType } from "../../validators"

/**
 * Starts the Stripe payment session for a subscription cart with the cart's
 * customer attached (see the workflow helper). Same response as the standard
 * POST /store/payment-collections/:id/payment-sessions.
 */
export async function POST(req: AuthenticatedMedusaRequest<StoreSubscriptionPaymentSessionType>, res: MedusaResponse) {
  const payment_collection = await initiateSubscriptionPaymentSession(req.scope, {
    cartId: req.params.id,
    providerId: req.validatedBody.provider_id,
    actorId: req.auth_context?.actor_id,
  })
  res.status(200).json({ payment_collection })
}
