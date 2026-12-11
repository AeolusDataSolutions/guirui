import { WorkflowResponse, createWorkflow } from "@medusajs/framework/workflows-sdk"
import { syncMixedSubscriptionPricingStep } from "./sync-pricing"

/** N-safe replacement for the add-on's sync workflow on mixed carts. */
export const syncMixedSubscriptionPricingWorkflow = createWorkflow(
  "sync-mixed-subscription-pricing",
  function (input: { cart_id: string }) {
    return new WorkflowResponse(syncMixedSubscriptionPricingStep(input))
  }
)
