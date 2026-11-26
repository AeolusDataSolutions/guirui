import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { updateOrdersStep } from "@medusajs/medusa/core-flows"

export type SetOrderMetadataInput = {
  id: string
  /** The complete new metadata object, so merge with the existing keys first. */
  metadata: Record<string, unknown>
}

/**
 * Sets an order's metadata, including on a canceled order.
 *
 * updateOrderWorkflow refuses canceled orders ("Order with id ... has been
 * canceled."), and the order.canceled event is only delivered after the order
 * is canceled, so subscribers that react to a cancel cannot use it. This runs
 * only core-flows' updateOrdersStep, which has no such check and rolls back on
 * failure. Use updateOrderWorkflow everywhere else.
 */
export const setOrderMetadataWorkflow = createWorkflow(
  "set-order-metadata",
  function (input: SetOrderMetadataInput) {
    const orders = updateOrdersStep({
      selector: { id: input.id },
      update: { metadata: input.metadata },
    })
    return new WorkflowResponse(orders)
  }
)
