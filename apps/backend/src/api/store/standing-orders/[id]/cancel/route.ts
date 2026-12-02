import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { cancelByBuyer } from "../../../../../workflows/standing-order/change"
import { retrieveStoreStandingOrder } from "../../query-config"
import { refusalAware } from "../../respond"

/** Cancels the standing order at once, with the switch off too. */
export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  await refusalAware(res, async () => {
    await cancelByBuyer(req.scope, req.params.id)
    res.json({ standing_order: await retrieveStoreStandingOrder(req.scope, req.params.id) })
  })
}
