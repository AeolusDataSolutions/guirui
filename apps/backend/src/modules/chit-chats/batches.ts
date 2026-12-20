import { MedusaError } from "@medusajs/framework/utils"
import type { ChitChatsClient } from "./client"
import type { ChitChatsBatch, ChitChatsConfig, ChitChatsMode, ChitChatsShipment } from "./types"

/**
 * Chit Chats batches: a group of parcels with postage, dropped off or picked
 * up together, with one batch label that says what is in the bag.
 * Everything here reads and changes Chit Chats only; no Medusa data changes.
 */

/** Postage bought and not yet handed to Chit Chats. Only these go in a batch. */
export const BATCHABLE_STATUS = "ready"
/** Batches still open to changes. Received batches are done. */
export const OPEN_BATCH_STATUSES = ["pending", "ready"] as const
/**
 * Chit Chats marks a batch "ready" as soon as it holds parcels, so both
 * pending and ready batches still take and give up parcels until received.
 */
export const EDITABLE_BATCH_STATUSES: readonly string[] = OPEN_BATCH_STATUSES
export const MAX_SHIPMENTS_PER_REQUEST = 200

export type BatchClient = Pick<
  ChitChatsClient,
  | "listShipments"
  | "listBatches"
  | "getBatch"
  | "createBatch"
  | "deleteBatch"
  | "addToBatch"
  | "removeFromBatch"
>

export type OrderLabel = { id: string; code: string }

/** Order codes for Medusa order ids. Missing ids are simply left out. */
export type OrderDescriber = (ids: string[]) => Promise<Map<string, OrderLabel>>

export type BoardShipment = {
  shipment_id: string
  status: string
  to_name: string | null
  /** The Medusa order, when the label was bought from Medusa. */
  order_id: string | null
  order_code: string | null
  carrier: string | null
  tracking_number: string | null
  amount_cad: string | null
  label_pdf_url: string | null
}

export type BoardBatch = {
  id: string
  status: string
  description: string | null
  created_at: string | null
  label_pdf_url: string | null
  editable: boolean
  shipments: BoardShipment[]
}

export type BatchBoard = {
  enabled: boolean
  mode: ChitChatsMode
  /** Parcels with postage that are in no batch yet. */
  unbatched: BoardShipment[]
  batches: BoardBatch[]
}

const refuse = (message: string): never => {
  throw new MedusaError(MedusaError.Types.INVALID_DATA, message)
}

const MEDUSA_ORDER_ID = /^order_[A-Za-z0-9]+$/

function toBoardShipment(
  shipment: ChitChatsShipment,
  orders: Map<string, OrderLabel>,
): BoardShipment {
  const orderId =
    shipment.order_id && MEDUSA_ORDER_ID.test(shipment.order_id) ? shipment.order_id : null
  const order = orderId ? orders.get(orderId) : undefined
  return {
    shipment_id: shipment.id,
    status: shipment.status,
    to_name: shipment.to_name,
    order_id: order ? order.id : null,
    order_code: order ? order.code : null,
    carrier: shipment.carrier,
    tracking_number: shipment.carrier_tracking_code,
    amount_cad: shipment.purchase_amount,
    label_pdf_url: shipment.postage_label_pdf_url,
  }
}

const newestFirst = (a: ChitChatsBatch, b: ChitChatsBatch): number =>
  (b.created_at ?? "").localeCompare(a.created_at ?? "") || b.id.localeCompare(a.id)

/** Open batches with their parcels, and parcels with postage that are in no batch. */
export async function buildBatchBoard(input: {
  config: ChitChatsConfig
  client: BatchClient | null
  describeOrders: OrderDescriber
}): Promise<BatchBoard> {
  const { config, client, describeOrders } = input
  if (!config.enabled || !client) {
    return { enabled: false, mode: config.mode, unbatched: [], batches: [] }
  }

  const [ready, ...batchLists] = await Promise.all([
    client.listShipments({ status: BATCHABLE_STATUS }),
    ...OPEN_BATCH_STATUSES.map((status) => client.listBatches(status)),
  ])
  const seen = new Set<string>()
  const batches = batchLists
    .flat()
    .filter((batch) => OPEN_BATCH_STATUSES.includes(batch.status as never))
    .filter((batch) => (seen.has(batch.id) ? false : (seen.add(batch.id), true)))
    .sort(newestFirst)
  const contents = await Promise.all(
    batches.map((batch) => client.listShipments({ batch_id: batch.id })),
  )

  const unbatched = ready.filter((shipment) => !shipment.batch_id)
  const orderIds = [...unbatched, ...contents.flat()]
    .map((shipment) => shipment.order_id)
    .filter((id): id is string => Boolean(id && MEDUSA_ORDER_ID.test(id)))
  const orders = orderIds.length > 0 ? await describeOrders([...new Set(orderIds)]) : new Map()

  return {
    enabled: true,
    mode: config.mode,
    unbatched: unbatched.map((shipment) => toBoardShipment(shipment, orders)),
    batches: batches.map((batch, index) => ({
      id: batch.id,
      status: batch.status,
      description: batch.description,
      created_at: batch.created_at,
      label_pdf_url: batch.label_pdf_url,
      editable: EDITABLE_BATCH_STATUSES.includes(batch.status),
      shipments: contents[index]
        .filter((shipment) => shipment.batch_id === batch.id)
        .map((shipment) => toBoardShipment(shipment, orders)),
    })),
  }
}

/** Distinct, trimmed ids. Refuses an empty or oversized list. */
export function cleanShipmentIds(ids: readonly string[]): string[] {
  const unique = [...new Set(ids.map((id) => id.trim()).filter(Boolean))]
  if (unique.length === 0) {
    refuse("Choose at least one parcel.")
  }
  if (unique.length > MAX_SHIPMENTS_PER_REQUEST) {
    refuse(`Choose at most ${MAX_SHIPMENTS_PER_REQUEST} parcels at a time.`)
  }
  return unique
}

/** Every id must be a parcel with postage that is in no batch. */
async function assertBatchable(client: BatchClient, ids: string[]): Promise<void> {
  const ready = await client.listShipments({ status: BATCHABLE_STATUS })
  const byId = new Map(ready.map((shipment) => [shipment.id, shipment]))
  for (const id of ids) {
    const shipment = byId.get(id)
    if (!shipment) {
      refuse(`Parcel ${id} has no postage waiting to ship, so it cannot go in a batch.`)
    }
    if (shipment?.batch_id) {
      refuse(`Parcel ${id} is already in batch ${shipment.batch_id}.`)
    }
  }
}

async function editableBatch(client: BatchClient, batchId: string): Promise<ChitChatsBatch> {
  const batch = await client.getBatch(batchId)
  if (!EDITABLE_BATCH_STATUSES.includes(batch.status)) {
    refuse(`Batch ${batchId} is ${batch.status}, so it can no longer be changed.`)
  }
  return batch
}

export function defaultBatchDescription(now: Date = new Date()): string {
  return `Medusa ${now.toISOString().slice(0, 10)}`
}

/**
 * Creates a batch and puts the parcels in it. If adding them fails, the empty
 * batch is deleted again so no stray batch is left behind.
 */
export async function createBatchWith(
  client: BatchClient,
  shipmentIds: readonly string[],
  description?: string,
): Promise<ChitChatsBatch> {
  const ids = cleanShipmentIds(shipmentIds)
  await assertBatchable(client, ids)
  const batch = await client.createBatch(description?.trim() || defaultBatchDescription())
  try {
    await client.addToBatch(batch.id, ids)
  } catch (error) {
    await client.deleteBatch(batch.id).catch(() => undefined)
    throw error
  }
  return batch
}

export async function addToOpenBatch(
  client: BatchClient,
  batchId: string,
  shipmentIds: readonly string[],
): Promise<void> {
  const ids = cleanShipmentIds(shipmentIds)
  await editableBatch(client, batchId)
  await assertBatchable(client, ids)
  await client.addToBatch(batchId, ids)
}

/** Takes parcels out of an open batch. Each one must be in that batch. */
export async function removeFromOpenBatch(
  client: BatchClient,
  batchId: string,
  shipmentIds: readonly string[],
): Promise<void> {
  const ids = cleanShipmentIds(shipmentIds)
  await editableBatch(client, batchId)
  const inside = new Set(
    (await client.listShipments({ batch_id: batchId }))
      .filter((shipment) => shipment.batch_id === batchId)
      .map((shipment) => shipment.id),
  )
  for (const id of ids) {
    if (!inside.has(id)) {
      refuse(`Parcel ${id} is not in batch ${batchId}.`)
    }
  }
  await client.removeFromBatch(ids)
}

/** Deletes an open batch that has no parcels left. */
export async function deleteEmptyBatch(client: BatchClient, batchId: string): Promise<void> {
  await editableBatch(client, batchId)
  const inside = (await client.listShipments({ batch_id: batchId })).filter(
    (shipment) => shipment.batch_id === batchId,
  )
  if (inside.length > 0) {
    refuse(`Batch ${batchId} still has ${inside.length} parcel(s). Take them out first.`)
  }
  await client.deleteBatch(batchId)
}
