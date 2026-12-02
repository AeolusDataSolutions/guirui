import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { estimateNewOrder, toldLines } from "../../../../utils/standing-order/estimate"
import type { StoreEstimateNewStandingOrderType } from "../validators"

/** What the first run of a standing order started from these items would charge. */
export const POST = async (
  req: AuthenticatedMedusaRequest<StoreEstimateNewStandingOrderType>,
  res: MedusaResponse,
) => {
  const { region_id, items } = req.validatedBody
  const estimate = await estimateNewOrder(req.scope, {
    customerId: req.auth_context.actor_id,
    regionId: region_id,
    items,
  })
  if (!estimate) {
    res.status(404).json({ type: "not_found", message: "Region not found." })
    return
  }
  if (estimate.problem) {
    res.status(400).json({ type: "invalid_data", message: estimate.problem })
    return
  }
  res.json({ items: toldLines(estimate.lines), total: estimate.total, tax_included: estimate.taxIncluded })
}
