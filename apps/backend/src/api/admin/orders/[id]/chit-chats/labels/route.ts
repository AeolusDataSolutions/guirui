import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { buyChitChatsLabelWorkflow } from "../../../../../../workflows/chit-chats/buy-chit-chats-label"
import type { AdminChitChatsBuyType } from "../validators"

/** Buys the quoted label and creates the Medusa fulfillment for it. */
export const POST = async (
  req: AuthenticatedMedusaRequest<AdminChitChatsBuyType>,
  res: MedusaResponse,
) => {
  const { result } = await buyChitChatsLabelWorkflow(req.scope).run({
    input: {
      ...req.validatedBody,
      order_id: req.params.id,
      created_by: req.auth_context?.actor_id,
    },
  })
  res.json({ fulfillment: { id: result.id } })
}
