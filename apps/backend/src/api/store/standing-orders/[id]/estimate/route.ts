import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { estimateRun, toldLines } from "../../../../../utils/standing-order/estimate"
import { isEnabled } from "../../../../../utils/standing-order/pricing"
import { REFUSALS } from "../../../../../workflows/standing-order/change"
import type { StoreEstimateStandingOrderType } from "../../validators"

/** What the next run would charge with these items, held prices included. Off with the switch, as edits are. */
export const POST = async (
  req: AuthenticatedMedusaRequest<StoreEstimateStandingOrderType>,
  res: MedusaResponse,
) => {
  if (!isEnabled(process.env)) {
    res.status(409).json({ type: "conflict", message: REFUSALS.off })
    return
  }
  const { lines, total, problem } = await estimateRun(req.scope, req.params.id, req.validatedBody.items)
  if (problem) {
    res.status(400).json({ type: "invalid_data", message: problem })
    return
  }
  // Built on the saved address, so the total includes its tax.
  res.json({ items: toldLines(lines), total, tax_included: true })
}
