import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { pauseByBuyer } from "../../../../../workflows/standing-order/change"
import { retrieveStoreStandingOrder } from "../../query-config"
import { refusalAware } from "../../respond"

/** Pauses the standing order until the buyer resumes it. */
export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  await refusalAware(res, async () => {
    await pauseByBuyer(req.scope, req.params.id)
    res.json({ standing_order: await retrieveStoreStandingOrder(req.scope, req.params.id) })
  })
}
