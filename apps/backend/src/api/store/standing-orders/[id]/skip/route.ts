import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { skipNextRun } from "../../../../../workflows/standing-order/change"
import { retrieveStoreStandingOrder } from "../../query-config"
import { refusalAware } from "../../respond"

/** Skips the upcoming shipment, before its charge day. */
export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  await refusalAware(res, async () => {
    await skipNextRun(req.scope, req.params.id)
    res.json({ standing_order: await retrieveStoreStandingOrder(req.scope, req.params.id) })
  })
}
