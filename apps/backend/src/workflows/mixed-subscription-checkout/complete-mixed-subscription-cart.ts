import {
  acquireLockStep,
  completeCartWorkflow,
  releaseLockStep,
} from "@medusajs/medusa/core-flows"
import { WorkflowResponse, createWorkflow, transform, when } from "@medusajs/framework/workflows-sdk"
import { createMixedSubscriptionsStep } from "./create-mixed-subscriptions"
import { syncSubscriptionCartPricingStep } from "./reorder"
import { syncMixedSubscriptionPricingStep } from "./sync-pricing"

export type CompleteMixedSubscriptionCartInput = { cart_id: string }

/**
 * Completes one cart containing one-time items and one or more subscription
 * lines, then starts one subscription per subscription line from a dedicated
 * renewal template cart. Reuses the order when the cart already completed
 * (Stripe webhook race) and creates only subscriptions that are still missing.
 */
export const completeMixedSubscriptionCartWorkflow = createWorkflow(
  "complete-mixed-subscription-cart",
  function (input: CompleteMixedSubscriptionCartInput) {
    acquireLockStep(
      transform({ input }, ({ input }) => ({ key: input.cart_id, timeout: 30, ttl: 120 }))
    )

    const pricingSync = syncSubscriptionCartPricingStep({
      cart_id: input.cart_id,
      allow_completed: true,
    })

    // The add-on step is not N-safe: its per-line write replaces every line's
    // adjustments. Run it, then write all subscription adjustments at once.
    when("sync-mixed-subscription-pricing", { pricingSync }, ({ pricingSync }) => !pricingSync.already_completed).then(() => {
      syncMixedSubscriptionPricingStep({ cart_id: input.cart_id })
    })

    const completedCart = completeCartWorkflow.runAsStep({
      input: transform({ input }, ({ input }) => ({ id: input.cart_id })),
    })
    const orderId = transform({ completedCart }, ({ completedCart }) => completedCart.id)
    const created = createMixedSubscriptionsStep({ cart_id: input.cart_id, order_id: orderId })

    releaseLockStep(transform({ input }, ({ input }) => ({ key: input.cart_id })))

    return new WorkflowResponse(
      transform({ created }, ({ created }) => ({
        order_id: created.order.id,
        subscription_ids: created.subscriptions.map((subscription) => subscription.id),
        order: created.order,
        subscriptions: created.subscriptions,
      }))
    )
  }
)
