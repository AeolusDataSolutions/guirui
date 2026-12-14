import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { enrollmentCart } from "../../../../../workflows/retail-subscriptions/enrollment"
import { isMixedSubscriptionCart } from "../../../../../workflows/mixed-subscription-checkout/plan"
import { syncMixedSubscriptionPricingWorkflow } from "../../../../../workflows/mixed-subscription-checkout/sync-mixed-subscription-pricing"
import { syncSubscriptionCartPricingWorkflow } from "../../../../../workflows/mixed-subscription-checkout/reorder"

/**
 * Prices subscription discounts. Single-line carts keep the add-on's
 * workflow; a mixed cart uses the N-safe workflow because the add-on's
 * per-line write replaces every line's adjustment.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const cart = await enrollmentCart(req.scope, { id: req.params.id })
  if (!cart) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found")

  const mixed = process.env.MIXED_SUBSCRIPTION_CHECKOUT_ENABLED === "true" && isMixedSubscriptionCart(cart as never)
  const { result } = mixed
    ? await syncMixedSubscriptionPricingWorkflow(req.scope).run({ input: { cart_id: req.params.id } })
    : await syncSubscriptionCartPricingWorkflow(req.scope).run({ input: { cart_id: req.params.id } })
  res.json(result)
}
