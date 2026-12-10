import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { claimGuestOrderWorkflow } from "../../../../../workflows/claim-guest-order/claim-guest-order"
import type { StoreClaimOrderType } from "./validators"

/**
 * Links the order the signed-in customer just placed as a guest to their
 * account. The caller proves it placed the order by presenting the completed
 * cart's id; see planClaimGuestOrder for the full set of checks.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<StoreClaimOrderType>,
  res: MedusaResponse,
) {
  const { result } = await claimGuestOrderWorkflow(req.scope).run({
    input: {
      order_id: req.validatedBody.order_id,
      cart_id: req.validatedBody.cart_id,
      customer_id: req.auth_context.actor_id,
    },
  })

  res.json(result)
}
