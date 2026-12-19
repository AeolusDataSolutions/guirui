import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { quoteChitChatsShipmentWorkflow } from "../../../../../../workflows/chit-chats/quote-chit-chats-shipment"
import type { AdminChitChatsQuoteType } from "../validators"

/** Prices the chosen items with Chit Chats. Buys nothing. */
export const POST = async (
  req: AuthenticatedMedusaRequest<AdminChitChatsQuoteType>,
  res: MedusaResponse,
) => {
  const { result } = await quoteChitChatsShipmentWorkflow(req.scope).run({
    input: { ...req.validatedBody, order_id: req.params.id },
  })
  res.json({ quote: result })
}
