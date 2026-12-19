import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import type { Parcel, SelectedItem } from "../../modules/chit-chats/types"
import { createChitChatsQuoteStep } from "./steps/create-chit-chats-quote"
import { loadChitChatsOrderStep } from "./steps/load-chit-chats-order"

export type QuoteChitChatsShipmentInput = {
  order_id: string
  items: SelectedItem[]
  parcel: Parcel
  replace_shipment_id?: string
}

/** Prices an order's parcel with Chit Chats without buying anything. */
export const quoteChitChatsShipmentWorkflow = createWorkflow(
  "quote-chit-chats-shipment",
  function (input: QuoteChitChatsShipmentInput) {
    const order = loadChitChatsOrderStep({ order_id: input.order_id })
    const quote = createChitChatsQuoteStep({
      order,
      items: input.items,
      parcel: input.parcel,
      replace_shipment_id: input.replace_shipment_id,
    })
    return new WorkflowResponse(quote)
  },
)
