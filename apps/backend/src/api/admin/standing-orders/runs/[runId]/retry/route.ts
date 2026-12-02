import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { STANDING_ORDER_MODULE } from "../../../../../../modules/standing-order"
import type StandingOrderModuleService from "../../../../../../modules/standing-order/service"
import { retryHeldRun } from "../../../../../../workflows/standing-order/retry-run"
import { refusalAware } from "../../../../../store/standing-orders/respond"
import { retrieveAdminStandingOrder } from "../../../query-config"

/**
 * Makes a held run due again. It only resets the run: the worker's job
 * charges it and places the order.
 */
export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  await refusalAware(res, async () => {
    const service: StandingOrderModuleService = req.scope.resolve(STANDING_ORDER_MODULE)
    const run = await service.retrieveStandingOrderRun(req.params.runId)
    await retryHeldRun(req.scope, run.id)
    res.json({ standing_order: await retrieveAdminStandingOrder(req.scope, run.standing_order_id) })
  })
}
