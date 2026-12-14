import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  completeMixedSubscriptionCartWorkflow,
  type CompleteMixedSubscriptionCartInput,
} from "../../../../../workflows/mixed-subscription-checkout/complete-mixed-subscription-cart"

/**
 * Completes a mixed cart once and starts one subscription per subscription
 * line. The response mirrors POST /store/carts/:id/subscribe, with every
 * subscription instead of one.
 */
export async function POST(req: MedusaRequest<CompleteMixedSubscriptionCartInput>, res: MedusaResponse) {
  const { result } = await completeMixedSubscriptionCartWorkflow(req.scope).run({
    input: { cart_id: req.params.id },
  })
  res.status(200).json({
    type: "order",
    order: result.order,
    subscriptions: result.subscriptions,
  })
}
