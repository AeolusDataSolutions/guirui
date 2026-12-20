import { z } from "@medusajs/framework/zod"
import { MAX_SHIPMENTS_PER_REQUEST } from "../../../../modules/chit-chats/batches"

const ShipmentIds = z.array(z.string().min(1).max(64)).min(1).max(MAX_SHIPMENTS_PER_REQUEST)

export const AdminCreateChitChatsBatch = z.object({
  shipment_ids: ShipmentIds,
  description: z.string().trim().max(100).optional(),
})

export const AdminChitChatsBatchShipments = z.object({
  shipment_ids: ShipmentIds,
})

export type AdminCreateChitChatsBatchType = z.infer<typeof AdminCreateChitChatsBatch>
export type AdminChitChatsBatchShipmentsType = z.infer<typeof AdminChitChatsBatchShipments>
