import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { STANDING_ORDER_MODULE } from "../../modules/standing-order"
import type StandingOrderModuleService from "../../modules/standing-order/service"
import { chargeOn, todayIn } from "./dates"
import type { ToldLine } from "./event-names"
import { itemsTotal } from "./pricing"
import {
  buildRunCart,
  deleteRunCart,
  RUN_ESTIMATE_METADATA_KEY,
  type RunCartInput,
  type RunCartLine,
} from "./run-cart"
import { checkRunItems, isStockError, ITEM_PROBLEMS, type RunItem } from "./run-items"

export type RunEstimate = {
  lines: RunCartLine[]
  /** What the run would charge, tax included. Items only when `problem` is set. */
  total: number
  problem: string | null
}

/** The lines a run stores as told: only variant, quantity and unit price. */
export const toldLines = (lines: readonly RunCartLine[]): ToldLine[] =>
  lines.map(({ variant_id, quantity, unit }) => ({ variant_id, quantity, unit }))

/** Same texts as a run's own checks. */
export const ESTIMATE_PROBLEMS = ITEM_PROBLEMS

async function cartTotal(container: MedusaContainer, cartId: string): Promise<number> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [cart],
  } = await query.graph({ entity: "cart", fields: ["id", "total"], filters: { id: cartId } })
  return Number(cart?.total)
}

/**
 * What the next run of a standing order would charge. Prices each item with the
 * buyer's ladder, the repeat-order discount and the held price, builds a
 * Wholesale cart the way a run does, reads its total (tax included) and deletes
 * the cart, even when a step throws. No stock is reserved, no payment is
 * started, and the cart is marked as an estimate.
 *
 * `items` replaces the saved items, and `shippingAddress` the saved address,
 * before an edit is saved. A held price keeps applying to an item only when the
 * same variant is already on the order at a quantity no greater than the new
 * one. Prices are those of `on`, else of the day the run charges, or today when
 * that day has passed.
 *
 * `problem` is set when the run could not go ahead: an unpublished, non-
 * Wholesale or sample variant, an item with no price, too little stock, or a
 * shipping price above zero.
 */
export async function estimateRun(
  container: MedusaContainer,
  standingOrderId: string,
  items?: readonly RunItem[],
  shippingAddress?: Record<string, unknown>,
  on?: string,
): Promise<RunEstimate> {
  const service: StandingOrderModuleService = container.resolve(STANDING_ORDER_MODULE)
  const order = await service.retrieveStandingOrder(standingOrderId, { relations: ["items"] })

  const today = todayIn(new Date())
  const chargeDay = order.next_ship_on ? chargeOn(order.next_ship_on) : today
  const { lines, problem } = await checkRunItems(
    container,
    order,
    items ?? order.items,
    on ?? (chargeDay > today ? chargeDay : today),
  )
  if (problem) {
    return { lines, total: itemsTotal(lines), problem }
  }
  return estimateCart(container, {
    customerId: order.customer_id,
    regionId: order.region_id,
    currencyCode: order.currency_code,
    shippingAddress: shippingAddress ?? (order.shipping_address as Record<string, unknown>),
    lines,
  })
}

/** Builds a marked Wholesale cart for priced lines, reads its total and deletes it. */
async function estimateCart(
  container: MedusaContainer,
  input: Omit<RunCartInput, "metadata" | "lines"> & { lines: RunCartLine[] },
): Promise<RunEstimate> {
  const { lines } = input
  let cartId: string | undefined
  try {
    const cart = await buildRunCart(container, {
      ...input,
      metadata: { [RUN_ESTIMATE_METADATA_KEY]: true },
    })
    cartId = cart.id
    return {
      lines,
      total: await cartTotal(container, cart.id),
      problem: cart.shippingAmount > 0 ? ESTIMATE_PROBLEMS.shipping : null,
    }
  } catch (error) {
    // Sold out since the check above.
    if (isStockError(error)) {
      return { lines, total: itemsTotal(lines), problem: ESTIMATE_PROBLEMS.stock }
    }
    throw error
  } finally {
    if (cartId) {
      await deleteRunCart(container, cartId)
    }
  }
}
