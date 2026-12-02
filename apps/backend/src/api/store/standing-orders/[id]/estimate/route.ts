import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { estimateRun, toldLines } from "../../../../../utils/standing-order/estimate"
import type { StoreEstimateStandingOrderType } from "../../validators"

/** What the next run would charge with these items, held prices included. */
export const POST = async (
  req: AuthenticatedMedusaRequest<StoreEstimateStandingOrderType>,
  res: MedusaResponse,
) => {
  const { lines, total, problem } = await estimateRun(req.scope, req.params.id, req.validatedBody.items)
  if (problem) {
    res.status(400).json({ type: "invalid_data", message: problem })
    return
  }
  // The saved address is priced with its tax, as the new-order estimate does.
  res.json({ items: toldLines(lines), total, tax_included: true })
}
