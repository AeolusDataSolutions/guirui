import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { updateSubscriptionPaymentMethodWorkflow } from "@reorderjs/reorder/workflows"
import {
  oldPaymentMethodOf,
  selectPaymentMethodSiblings,
  type SubscriptionForPaymentMatch,
} from "./selection"
import type { StoreUpdatePaymentMethodAllBody } from "./validators"

const MATCH_FIELDS = ["id", "customer_id", "status", "cancelled_at", "cancel_effective_at", "payment_context"]

type Request = AuthenticatedMedusaRequest<StoreUpdatePaymentMethodAllBody>

async function listCustomerSubscriptions(req: Request, customerId: string): Promise<SubscriptionForPaymentMatch[]> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "subscription",
    fields: MATCH_FIELDS,
    filters: { customer_id: customerId },
  })
  return data as unknown as SubscriptionForPaymentMatch[]
}

async function updateOne(req: Request, id: string, providerId: string | null): Promise<void> {
  await updateSubscriptionPaymentMethodWorkflow(req.scope).run({
    input: {
      id,
      payment_method_id: req.validatedBody.payment_method_id,
      provider_id: providerId,
      triggered_by: req.auth_context.actor_id,
      // ActivityLogActorType.CUSTOMER
      actor_type: "customer",
    },
  })
}

/** Moves one subscription to a new card, then every other one on the same old card. */
export async function POST(req: Request, res: MedusaResponse) {
  const customerId = req.auth_context.actor_id
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)
  // Read before the first update: the siblings are matched on the old card.
  const subscriptions = await listCustomerSubscriptions(req, customerId)
  const target = subscriptions.find((subscription) => subscription.id === req.params.id)
  if (!target) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Subscription '${req.params.id}' was not found for the authenticated customer.`
    )
  }
  const old = oldPaymentMethodOf(target)
  const siblings = selectPaymentMethodSiblings(subscriptions, {
    customerId,
    excludeId: target.id,
    old,
    newReference: req.validatedBody.payment_method_id,
  })
  const providerId = req.validatedBody.provider_id ?? null

  await updateOne(req, target.id, providerId)
  const updatedIds = [target.id]
  const failedIds: string[] = []
  for (const sibling of siblings) {
    try {
      await updateOne(req, sibling.id, providerId)
      updatedIds.push(sibling.id)
    } catch (error) {
      failedIds.push(sibling.id)
      const reason = error instanceof Error ? error.message : "unknown error"
      logger.error(`[Subscription card update] ${sibling.id} stayed on its old card: ${reason}`)
    }
  }

  return res.json({ subscription_id: target.id, updated_ids: updatedIds, failed_ids: failedIds })
}
