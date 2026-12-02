import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { startCardSetup } from "../../../../workflows/standing-order/card"
import { refusalAware } from "../respond"

/** Starts saving a card for standing orders. Answers only the card form's client secret. */
export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  await refusalAware(res, async () => {
    res.json({ client_secret: await startCardSetup(req.scope, req.auth_context.actor_id) })
  })
}
