import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { standingOrdersForOrder } from "../../query-config"

/** For an order's page: the standing order it started, and the run that placed it. */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  res.json(await standingOrdersForOrder(req.scope, req.params.orderId))
}
