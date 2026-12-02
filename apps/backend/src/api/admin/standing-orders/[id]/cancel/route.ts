import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { cancelByAdmin } from "../../../../../workflows/standing-order/change"
import { refusalAware } from "../../../../store/standing-orders/respond"
import { retrieveAdminStandingOrder } from "../../query-config"

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  await refusalAware(res, async () => {
    // Read first: an unknown id is not found.
    await retrieveAdminStandingOrder(req.scope, req.params.id)
    await cancelByAdmin(req.scope, req.params.id)
    res.json({ standing_order: await retrieveAdminStandingOrder(req.scope, req.params.id) })
  })
}
