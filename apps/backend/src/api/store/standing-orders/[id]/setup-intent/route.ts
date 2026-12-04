import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { startCardSetup } from "../../../../../workflows/standing-order/card"
import { refusalAware } from "../../respond"

/** Saves replacement cards in the Stripe account the standing order belongs to. */
export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  await refusalAware(res, async () => {
    const clientSecret = await startCardSetup(req.scope, req.auth_context.actor_id, req.params.id)
    res.json({ client_secret: clientSecret })
  })
}
