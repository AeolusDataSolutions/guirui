import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { removeFromOpenBatch } from "../../../../../../modules/chit-chats/batches"
import { batchClient } from "../../helpers"
import type { AdminChitChatsBatchShipmentsType } from "../../validators"

/** Takes parcels out of a pending batch. */
export const POST = async (
  req: AuthenticatedMedusaRequest<AdminChitChatsBatchShipmentsType>,
  res: MedusaResponse,
) => {
  await removeFromOpenBatch(batchClient(), req.params.id, req.validatedBody.shipment_ids)
  res.json({ batch: { id: req.params.id } })
}
