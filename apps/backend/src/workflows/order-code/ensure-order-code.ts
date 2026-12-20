import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { ORDER_CODE_MODULE } from "../../modules/order-code"
import type OrderCodeModuleService from "../../modules/order-code/service"
import { generateOrderCode } from "../../modules/order-code/utils/code"

export type EnsuredOrderCode = { id: string; code: string; created: boolean }

type Options = { generate?: () => string; attempts?: number }

const DEFAULT_ATTEMPTS = 5

function isUniqueViolation(error: unknown): boolean {
  const e = error as { code?: string; type?: string; message?: string } | null
  if (!e) return false
  if (e.code === "23505") return true
  if (e.type === "duplicate_error") return true
  return /duplicate key|unique constraint|already exists/i.test(e.message ?? "")
}

/**
 * Gives an order its public code if it has none, and returns the code either
 * way. Safe to call from several places at once: the unique indexes on code and
 * order_id decide, a collision on the code retries with a new one, and a lost
 * race on the order returns the winner's code. The winner saves its code before
 * linking it, so a code found here is linked too if it still has to be: the
 * caller can read `order.order_code` as soon as this returns.
 */
export async function ensureOrderCode(
  container: Pick<MedusaContainer, "resolve">,
  orderId: string,
  options: Options = {},
): Promise<EnsuredOrderCode> {
  const generate = options.generate ?? generateOrderCode
  const attempts = options.attempts ?? DEFAULT_ATTEMPTS
  const service: OrderCodeModuleService = container.resolve(ORDER_CODE_MODULE)

  // Medusa rejects a second link for an order, even an identical one, so a code
  // that is already linked, or gets linked meanwhile, must not count as a failure.
  const linkToOrder = async (orderCodeId: string) => {
    const link = container.resolve(ContainerRegistrationKeys.LINK)
    const definition = {
      [Modules.ORDER]: { order_id: orderId },
      [ORDER_CODE_MODULE]: { order_code_id: orderCodeId },
    }
    const isLinked = async () => (await link.list(definition)).length > 0

    if (await isLinked()) return
    try {
      await link.create(definition)
    } catch (error) {
      if (!(await isLinked())) throw error
    }
  }

  const existingFor = async () => {
    const [row] = await service.listOrderCodes({ order_id: orderId })
    if (!row) return null
    await linkToOrder(row.id)
    return { id: row.id, code: row.code, created: false }
  }

  const existing = await existingFor()
  if (existing) return existing

  for (let attempt = 0; attempt < attempts; attempt++) {
    let row: { id: string; code: string }
    try {
      row = await service.createOrderCodes({ code: generate(), order_id: orderId })
    } catch (error) {
      if (!isUniqueViolation(error)) throw error
      // Either another writer just gave this order its code, or the random code collided.
      const winner = await existingFor()
      if (winner) return winner
      continue
    }

    try {
      await linkToOrder(row.id)
    } catch (error) {
      await service.deleteOrderCodes(row.id)
      throw error
    }
    return { id: row.id, code: row.code, created: true }
  }

  throw new Error(`Could not generate a unique order code for ${orderId} after ${attempts} attempts`)
}
