import { sdk } from "./client"
import type { ChitChatsMode } from "./chit-chats"

export type BatchParcel = {
  shipment_id: string
  status: string
  to_name: string | null
  order_id: string | null
  order_code: string | null
  carrier: string | null
  tracking_number: string | null
  amount_cad: string | null
  label_pdf_url: string | null
}

export type Batch = {
  id: string
  status: string
  description: string | null
  created_at: string | null
  label_pdf_url: string | null
  editable: boolean
  shipments: BatchParcel[]
}

export type BatchBoard = {
  enabled: boolean
  mode: ChitChatsMode
  unbatched: BatchParcel[]
  batches: Batch[]
}

export const BATCHES_QUERY_KEY = ["chit-chats-batches"] as const

/** Ids from a selection map that are still on screen, in screen order. */
export function selectedIds(
  parcels: BatchParcel[],
  selection: Record<string, boolean>
): string[] {
  return parcels
    .filter((parcel) => selection[parcel.shipment_id])
    .map((parcel) => parcel.shipment_id)
}

/** "GR-ABC123" when the label came from Medusa, else the name on the parcel. */
export function parcelTitle(parcel: BatchParcel): string {
  return parcel.order_code ?? parcel.to_name ?? parcel.shipment_id
}

/** Batches that still take or give up parcels. */
export const editableBatches = (board: BatchBoard | undefined): Batch[] =>
  (board?.batches ?? []).filter((batch) => batch.editable)

export const fetchBatchBoard = (): Promise<{ chit_chats: BatchBoard }> =>
  sdk.client.fetch<{ chit_chats: BatchBoard }>("/admin/chit-chats/batches")

export const createBatch = (
  shipmentIds: string[],
  description?: string
): Promise<{ batch: { id: string } }> =>
  sdk.client.fetch<{ batch: { id: string } }>("/admin/chit-chats/batches", {
    method: "POST",
    body: { shipment_ids: shipmentIds, ...(description ? { description } : {}) },
  })

export const addToBatch = (batchId: string, shipmentIds: string[]): Promise<unknown> =>
  sdk.client.fetch(`/admin/chit-chats/batches/${encodeURIComponent(batchId)}/shipments`, {
    method: "POST",
    body: { shipment_ids: shipmentIds },
  })

export const removeFromBatch = (batchId: string, shipmentIds: string[]): Promise<unknown> =>
  sdk.client.fetch(`/admin/chit-chats/batches/${encodeURIComponent(batchId)}/remove`, {
    method: "POST",
    body: { shipment_ids: shipmentIds },
  })

export const deleteBatch = (batchId: string): Promise<unknown> =>
  sdk.client.fetch(`/admin/chit-chats/batches/${encodeURIComponent(batchId)}`, {
    method: "DELETE",
  })
