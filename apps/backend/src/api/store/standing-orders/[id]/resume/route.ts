import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { resumeByBuyer } from "../../../../../workflows/standing-order/change"
import { retrieveStoreStandingOrder } from "../../query-config"
import { refusalAware } from "../../respond"

/** Resumes a paused standing order at least 5 days from today. */
export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  await refusalAware(res, async () => {
    await resumeByBuyer(req.scope, req.params.id)
    res.json({ standing_order: await retrieveStoreStandingOrder(req.scope, req.params.id) })
  })
}
