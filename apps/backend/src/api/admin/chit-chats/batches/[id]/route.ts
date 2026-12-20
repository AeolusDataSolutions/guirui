import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { deleteEmptyBatch } from "../../../../../modules/chit-chats/batches"
import { batchClient } from "../helpers"

/** Deletes a pending batch that has no parcels left. */
export const DELETE = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  await deleteEmptyBatch(batchClient(), req.params.id)
  res.json({ id: req.params.id, object: "chit_chats_batch", deleted: true })
}
