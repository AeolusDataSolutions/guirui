import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { readChitChatsConfig } from "../../../modules/chit-chats/config"
import { createChitChatsClient } from "../../../modules/chit-chats/runtime"
import type { OrderFacts } from "../../../modules/chit-chats/order-facts"
import { createQuote, type QuoteResult } from "../../../modules/chit-chats/quote"
import type { Parcel, SelectedItem } from "../../../modules/chit-chats/types"

export type CreateChitChatsQuoteInput = {
  order: OrderFacts
  items: SelectedItem[]
  parcel: Parcel
  replace_shipment_id?: string
}

/** Creates the unpaid quote. If a later step fails the quote is deleted. */
export const createChitChatsQuoteStep = createStep(
  "create-chit-chats-quote",
  async (input: CreateChitChatsQuoteInput) => {
    const client = createChitChatsClient()
    const result = await createQuote(client, {
      ...input,
      manufacturer: readChitChatsConfig().manufacturer,
    })
    return new StepResponse<QuoteResult, string>(result, result.shipment_id)
  },
  async (shipmentId) => {
    if (shipmentId) {
      await createChitChatsClient().deleteShipment(shipmentId).catch(() => undefined)
    }
  },
)
