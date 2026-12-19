import {
  acquireLockStep,
  createOrderFulfillmentWorkflow,
  releaseLockStep,
} from "@medusajs/medusa/core-flows"
import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import type { SelectedItem } from "../../modules/chit-chats/types"
import { loadChitChatsOrderStep } from "./steps/load-chit-chats-order"
import { prepareChitChatsLabelStep } from "./steps/prepare-chit-chats-label"

export type BuyChitChatsLabelInput = {
  order_id: string
  shipment_id: string
  postage_type: string
  expected_amount: string
  items: SelectedItem[]
  created_by?: string
}

export const chitChatsLockKey = (orderId: string): string => `chit-chats-order-${orderId}`

/**
 * Buys the label for a quote and records it as a Medusa fulfillment. One lock
 * per order is taken before anything is read or bought, so a double click can
 * neither buy twice nor roll back the first label: the second run waits, then
 * finds the units fulfilled and stops before any purchase. The purchase itself
 * happens in the provider's createFulfillment; if a later step fails, Medusa
 * cancels the fulfillment and the provider refunds the label.
 */
export const buyChitChatsLabelWorkflow = createWorkflow(
  "buy-chit-chats-label",
  function (input: BuyChitChatsLabelInput) {
    acquireLockStep(
      transform({ input }, ({ input }) => ({
        key: chitChatsLockKey(input.order_id),
        timeout: 30,
        ttl: 120,
      })),
    )

    const order = loadChitChatsOrderStep({ order_id: input.order_id })
    const prepared = prepareChitChatsLabelStep({ order, items: input.items })

    const fulfillmentInput = transform({ input, prepared }, ({ input, prepared }) => ({
      order_id: input.order_id,
      items: input.items.map(({ id, quantity }) => ({ id, quantity })),
      shipping_option_id: prepared.shipping_option_id,
      created_by: input.created_by,
      additional_data: {
        chit_chats: {
          shipment_id: input.shipment_id,
          postage_type: input.postage_type,
          expected_amount: input.expected_amount,
          items: input.items,
        },
      },
    }))
    const fulfillment = createOrderFulfillmentWorkflow.runAsStep({ input: fulfillmentInput })

    releaseLockStep(transform({ input }, ({ input }) => ({ key: chitChatsLockKey(input.order_id) })))

    return new WorkflowResponse(transform({ fulfillment }, ({ fulfillment }) => ({ id: fulfillment.id })))
  },
)
