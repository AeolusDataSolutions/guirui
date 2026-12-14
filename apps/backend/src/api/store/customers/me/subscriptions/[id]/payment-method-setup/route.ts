import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { cardSetupProviderOf, startSubscriptionCardSetup, type SetupSubscription } from "./setup"

/**
 * Starts saving a new card from the subscription page. The card is saved on the
 * Stripe account the subscription already uses; the customer then applies it
 * with payment-method-all, which moves every subscription on the old card.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context.actor_id
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "subscription",
    fields: ["id", "customer_id", "payment_context"],
    filters: { id: [req.params.id], customer_id: customerId },
  })
  const subscription = data[0] as unknown as SetupSubscription | undefined
  if (!subscription) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Subscription '${req.params.id}' was not found for the authenticated customer.`
    )
  }
  const providerId = cardSetupProviderOf(subscription)
  if (!providerId) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "This subscription does not pay by Stripe card, so a card cannot be added here."
    )
  }
  const clientSecret = await startSubscriptionCardSetup(req.scope, { customerId, providerId })
  return res.json({ provider_id: providerId, client_secret: clientSecret })
}
