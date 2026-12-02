import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { changeStandingOrder } from "../../../../workflows/standing-order/change"
import { retrieveStoreStandingOrder } from "../query-config"
import { refusalAware } from "../respond"
import type { StoreChangeStandingOrderType } from "../validators"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  res.json({ standing_order: await retrieveStoreStandingOrder(req.scope, req.params.id) })
}

/** Changes items, cadence, ship day or address. See `changeStandingOrder`. */
export const POST = async (
  req: AuthenticatedMedusaRequest<StoreChangeStandingOrderType>,
  res: MedusaResponse,
) => {
  const { items, expected_total, weeks, day, shipping_address } = req.validatedBody
  await refusalAware(res, async () => {
    await changeStandingOrder(req.scope, req.params.id, {
      items,
      expectedTotal: expected_total,
      weeks: weeks as never,
      day: day as never,
      shipping_address,
    })
    res.json({ standing_order: await retrieveStoreStandingOrder(req.scope, req.params.id) })
  })
}
