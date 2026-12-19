import { toOrderFacts, ORDER_FACT_FIELDS } from "./order-facts"
import { CHIT_CHATS_PROVIDER_ID, type ChitChatsConfig, type ChitChatsMode } from "./types"
import type { ChitChatsShipment } from "./types"

export const PANEL_FIELDS = [
  ...ORDER_FACT_FIELDS,
  "fulfillments.id",
  "fulfillments.provider_id",
  "fulfillments.canceled_at",
  "fulfillments.shipped_at",
  "fulfillments.data",
  "fulfillments.labels.tracking_number",
  "fulfillments.labels.tracking_url",
]

export type PanelItem = {
  id: string
  title: string
  sku: string
  quantity: number
  weight_g: number | null
}

export type PanelLabel = {
  fulfillment_id: string
  shipment_id: string
  status: string | null
  postage_type: string
  amount_cad: string | null
  tracking_number: string
  tracking_url: string
  label_pdf_url: string | null
  shipped: boolean
  unavailable: boolean
}

export type Panel = {
  enabled: boolean
  mode: ChitChatsMode
  items: PanelItem[]
  labels: PanelLabel[]
}

type Raw = Record<string, any>

export type ShipmentReader = (id: string) => Promise<ChitChatsShipment>

const text = (value: unknown): string => (typeof value === "string" ? value : "")

async function readLabel(
  fulfillment: Raw,
  config: ChitChatsConfig,
  read: ShipmentReader,
): Promise<PanelLabel> {
  const data = (fulfillment.data ?? {}) as Raw
  const shipmentId = text(data.chit_chats_shipment_id)
  const stored = (fulfillment.labels ?? [])[0] ?? {}
  const live: ChitChatsShipment | null =
    config.enabled && shipmentId
      ? await read(shipmentId).catch(() => null)
      : null
  return {
    fulfillment_id: String(fulfillment.id),
    shipment_id: shipmentId,
    status: live?.status ?? null,
    postage_type: text(data.postage_type),
    amount_cad: live?.purchase_amount ?? (text(data.amount_cad) || null),
    tracking_number: live?.carrier_tracking_code ?? text(stored.tracking_number),
    tracking_url: live?.tracking_url ?? text(stored.tracking_url),
    label_pdf_url: live?.postage_label_pdf_url ?? null,
    shipped: Boolean(fulfillment.shipped_at),
    unavailable: live === null,
  }
}

/**
 * What the order page shows: items still to ship, and each live Chit Chats
 * label. If Chit Chats cannot be reached the stored tracking is still returned.
 */
export async function buildPanel(input: {
  order: Raw
  config: ChitChatsConfig
  read: ShipmentReader
}): Promise<Panel> {
  const { order, config, read } = input
  const facts = toOrderFacts(order)
  const items = facts.items
    .filter((line) => line.requires_shipping && line.unfulfilled > 0)
    .map((line) => ({
      id: line.id,
      title: line.title,
      sku: line.sku,
      quantity: line.unfulfilled,
      weight_g: line.weight_g,
    }))
  const ours = ((order.fulfillments ?? []) as Raw[]).filter(
    (fulfillment) =>
      fulfillment?.provider_id === CHIT_CHATS_PROVIDER_ID && !fulfillment.canceled_at,
  )
  const labels = await Promise.all(ours.map((entry) => readLabel(entry, config, read)))
  return { enabled: config.enabled, mode: config.mode, items, labels }
}
