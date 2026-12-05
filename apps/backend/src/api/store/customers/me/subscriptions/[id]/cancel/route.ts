import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { cancelSubscriptionWorkflow } from "@reorderjs/reorder/workflows"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await cancelSubscriptionWorkflow(req.scope).run({
    input: {
      id: req.params.id,
      customer_id: req.auth_context.actor_id,
      effective_at: "immediately",
      reason: "Customer requested cancellation",
    },
  })
  return res.json({
    subscription: {
      id: result.subscription.id,
      status: result.subscription.status,
      cancel_effective_at: result.subscription.cancel_effective_at ?? null,
    },
  })
}
