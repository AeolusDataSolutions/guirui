import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { addToOpenBatch } from "../../../../../../modules/chit-chats/batches"
import { batchClient } from "../../helpers"
import type { AdminChitChatsBatchShipmentsType } from "../../validators"

/** Adds parcels with postage to a pending batch. */
export const POST = async (
  req: AuthenticatedMedusaRequest<AdminChitChatsBatchShipmentsType>,
  res: MedusaResponse,
) => {
  await addToOpenBatch(batchClient(), req.params.id, req.validatedBody.shipment_ids)
  res.json({ batch: { id: req.params.id } })
}
