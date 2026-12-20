import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { OrderDescriber, OrderLabel } from "../../../../modules/chit-chats/batches"
import { createChitChatsClient } from "../../../../modules/chit-chats/runtime"

/** A client for the configured account, or a clear "not configured" error. */
export const batchClient = () => createChitChatsClient()

/** Public order codes (GR-...) for Medusa order ids, falling back to #display_id. */
export function orderDescriber(scope: MedusaContainer): OrderDescriber {
  return async (ids) => {
    const query = scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "order",
      fields: ["id", "display_id", "order_code.code"],
      filters: { id: ids },
    })
    const labels = new Map<string, OrderLabel>()
    for (const order of data as Record<string, any>[]) {
      const code =
        typeof order.order_code?.code === "string" && order.order_code.code
          ? order.order_code.code
          : `#${order.display_id}`
      labels.set(String(order.id), { id: String(order.id), code })
    }
    return labels
  }
}
