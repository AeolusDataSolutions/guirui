import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { ORDER_CODE_MODULE } from "../modules/order-code"
import type OrderCodeModuleService from "../modules/order-code/service"
import { ensureOrderCode } from "../workflows/order-code/ensure-order-code"

const PAGE_SIZE = 500

/**
 * Gives every existing order without a public code one. Calls the module
 * directly, so it emits no events (nothing re-sends an email). Returns the
 * order ids that got a code now. Safe to run again.
 */
export async function backfillOrderCodes(container: MedusaContainer): Promise<string[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const service: OrderCodeModuleService = container.resolve(ORDER_CODE_MODULE)

  const assigned: string[] = []
  for (let skip = 0; ; skip += PAGE_SIZE) {
    const { data: orders } = await query.graph({
      entity: "order",
      fields: ["id"],
      pagination: { skip, take: PAGE_SIZE, order: { created_at: "ASC", id: "ASC" } },
    })
    if (orders.length === 0) break

    const ids = orders.map((order) => order.id as string)
    const existing = await service.listOrderCodes({ order_id: ids }, { select: ["order_id"] })
    const have = new Set(existing.map((row) => row.order_id))

    for (const id of ids) {
      if (have.has(id)) continue
      const result = await ensureOrderCode(container, id)
      if (result.created) assigned.push(id)
    }
    if (orders.length < PAGE_SIZE) break
  }
  return assigned
}
