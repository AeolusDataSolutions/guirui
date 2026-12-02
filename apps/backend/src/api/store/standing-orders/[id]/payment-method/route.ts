import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { changeCard } from "../../../../../workflows/standing-order/card"
import { retrieveStoreStandingOrder } from "../../query-config"
import { refusalAware } from "../../respond"
import type { StoreChangeStandingOrderCardType } from "../../validators"

/** Charges the standing order to another of the buyer's saved cards. */
export const POST = async (
  req: AuthenticatedMedusaRequest<StoreChangeStandingOrderCardType>,
  res: MedusaResponse,
) => {
  await refusalAware(res, async () => {
    await changeCard(req.scope, {
      orderId: req.params.id,
      customerId: req.auth_context.actor_id,
      paymentMethodId: req.validatedBody.payment_method_id,
    })
    res.json({ standing_order: await retrieveStoreStandingOrder(req.scope, req.params.id) })
  })
}
