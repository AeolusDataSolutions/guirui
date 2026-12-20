import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { buildBatchBoard, createBatchWith } from "../../../../modules/chit-chats/batches"
import { readChitChatsConfig } from "../../../../modules/chit-chats/config"
import { batchClient, orderDescriber } from "./helpers"
import type { AdminCreateChitChatsBatchType } from "./validators"

/** Open batches with their parcels, and parcels with postage in no batch yet. */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const config = readChitChatsConfig()
  const board = await buildBatchBoard({
    config,
    client: config.enabled ? batchClient() : null,
    describeOrders: orderDescriber(req.scope),
  })
  res.json({ chit_chats: board })
}

/** Creates a batch with the chosen parcels. */
export const POST = async (
  req: AuthenticatedMedusaRequest<AdminCreateChitChatsBatchType>,
  res: MedusaResponse,
) => {
  const { shipment_ids, description } = req.validatedBody
  const batch = await createBatchWith(batchClient(), shipment_ids, description)
  res.status(201).json({ batch: { id: batch.id, status: batch.status } })
}
