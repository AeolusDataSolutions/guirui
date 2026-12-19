import { MedusaError } from "@medusajs/framework/utils"
import type { OrderFacts } from "./order-facts"
import { buildShipmentPayload, toQuoteRates, type QuoteRate } from "./payload"
import { isUnpaid } from "./statuses"
import type { ChitChatsClient } from "./client"
import type { Manufacturer, Parcel, SelectedItem } from "./types"

export type QuoteApi = Pick<ChitChatsClient, "createShipment" | "getShipment" | "deleteShipment">

export type QuoteResult = { shipment_id: string; rates: QuoteRate[] }

export type QuoteInput = {
  order: OrderFacts
  items: readonly SelectedItem[]
  parcel: Parcel
  manufacturer: Manufacturer | null
  replace_shipment_id?: string
}

/** The earlier quote may be replaced only if it is this order's and still unpaid. */
async function checkReplaceable(api: QuoteApi, orderId: string, shipmentId: string) {
  const earlier = await api.getShipment(shipmentId)
  if (earlier.order_id !== orderId) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "That earlier quote belongs to a different order.",
    )
  }
  return isUnpaid(earlier.status)
}

/**
 * Creates an unpaid shipment (a quote) and returns its rates, cheapest first.
 * Nothing is bought. The quote this one replaces is deleted afterwards; a
 * failed delete leaves a harmless unpaid quote behind.
 */
export async function createQuote(api: QuoteApi, input: QuoteInput): Promise<QuoteResult> {
  const { order, items, parcel, manufacturer, replace_shipment_id: replaceId } = input
  const payload = buildShipmentPayload({ order, selected: items, parcel, manufacturer })
  const deletable = replaceId ? await checkReplaceable(api, order.id, replaceId) : false
  const shipment = await api.createShipment(payload)
  if (replaceId && deletable) {
    await api.deleteShipment(replaceId).catch(() => undefined)
  }
  const rates = toQuoteRates(shipment)
  if (rates.length === 0) {
    await api.deleteShipment(shipment.id).catch(() => undefined)
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Chit Chats returned no rates for this parcel. Check the address, weight and size.",
    )
  }
  return { shipment_id: shipment.id, rates }
}
