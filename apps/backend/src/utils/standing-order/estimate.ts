import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { STANDING_ORDER_MODULE } from "../../modules/standing-order"
import type StandingOrderModuleService from "../../modules/standing-order/service"
import { priceBreaksFor } from "../wholesale-price-breaks-query"
import { isSampleProduct } from "../wholesale-samples"
import { isWholesaleChannel } from "../wholesale"
import { chargeOn, todayIn } from "./dates"
import { itemsTotal, percentOff, unitPrice } from "./pricing"
import {
  buildRunCart,
  deleteRunCart,
  RUN_ESTIMATE_METADATA_KEY,
  type RunCartLine,
} from "./run-cart"

export type RunEstimate = {
  lines: RunCartLine[]
  /** What the run would charge, tax included. Items only when `problem` is set. */
  total: number
  problem: string | null
}

export const ESTIMATE_PROBLEMS = {
  empty: "There are no items to ship.",
  unavailable: "An item is not for sale to wholesale buyers.",
  unpriced: "An item has no wholesale price.",
  stock: "There is not enough stock.",
  shipping: "Shipping is not free.",
} as const

type Item = { variant_id: string; quantity: number }

/** Adds the quantities of lines that name the same variant. */
const merged = (items: readonly Item[]): Item[] => {
  const quantities = new Map<string, number>()
  for (const { variant_id, quantity } of items) {
    quantities.set(variant_id, (quantities.get(variant_id) ?? 0) + Number(quantity))
  }
  return [...quantities].map(([variant_id, quantity]) => ({ variant_id, quantity }))
}

async function unsellableVariantIds(
  container: MedusaContainer,
  variantIds: string[],
): Promise<Set<string>> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_variant",
    fields: ["id", "product.status", "product.metadata", "product.sales_channels.metadata"],
    filters: { id: variantIds },
  })
  const sellable = new Set(
    data
      .filter(
        ({ product }) =>
          product?.status === "published" &&
          !isSampleProduct(product) &&
          product.sales_channels?.some((channel) => isWholesaleChannel(channel)),
      )
      .map(({ id }) => id),
  )
  return new Set(variantIds.filter((id) => !sellable.has(id)))
}

/**
 * Medusa refuses a cart when stock is short (a coded error), or when a tracked
 * variant has no stock at the channel's locations (an uncoded one that only
 * names the stock location or inventory items).
 */
const isStockError = (error: unknown): boolean => {
  // Workflows rebuild errors, so match the fields rather than the class.
  const { type, code, message } = (error ?? {}) as Record<string, unknown>
  return (
    code === MedusaError.Codes.INSUFFICIENT_INVENTORY ||
    (type === MedusaError.Types.INVALID_DATA &&
      /stock location|inventory items/i.test(String(message)))
  )
}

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
 * `items` replaces the saved items before an edit is saved. A held price keeps
 * applying to an item only when the same variant is already on the order at a
 * quantity no greater than the new one. Prices are those of the day the run
 * charges, or today when that day has passed.
 *
 * `problem` is set when the run could not go ahead: an unpublished, non-
 * Wholesale or sample variant, an item with no price, too little stock, or a
 * shipping price above zero.
 */
export async function estimateRun(
  container: MedusaContainer,
  standingOrderId: string,
  items?: readonly Item[],
): Promise<RunEstimate> {
  const service: StandingOrderModuleService = container.resolve(STANDING_ORDER_MODULE)
  const order = await service.retrieveStandingOrder(standingOrderId, { relations: ["items"] })

  const requested = merged(items ?? order.items)
  if (!requested.length) {
    return { lines: [], total: 0, problem: ESTIMATE_PROBLEMS.empty }
  }

  const today = todayIn(new Date())
  const chargeDay = order.next_ship_on ? chargeOn(order.next_ship_on) : today
  const on = chargeDay > today ? chargeDay : today
  const variantIds = requested.map(({ variant_id }) => variant_id)

  const [unsellable, breaks] = await Promise.all([
    unsellableVariantIds(container, variantIds),
    priceBreaksFor(container, {
      customerId: order.customer_id,
      regionId: order.region_id,
      currencyCode: order.currency_code,
      variantIds,
    }),
  ])
  const saved = new Map(order.items.map((item) => [item.variant_id, item]))
  const discount = percentOff(process.env)

  const lines: RunCartLine[] = []
  let problem: string | null = null
  for (const { variant_id, quantity } of requested) {
    const held = saved.get(variant_id)
    const unit = unitPrice({
      breaks: breaks[variant_id] ?? [],
      quantity,
      percentOff: discount,
      held:
        held && held.held_amount != null && held.held_until && Number(held.quantity) <= quantity
          ? { amount: Number(held.held_amount), until: held.held_until }
          : null,
      on,
    })
    if (unsellable.has(variant_id)) {
      problem ??= ESTIMATE_PROBLEMS.unavailable
    } else if (unit === null) {
      problem ??= ESTIMATE_PROBLEMS.unpriced
    } else {
      lines.push({ variant_id, quantity, unit })
    }
  }
  if (problem) {
    return { lines, total: itemsTotal(lines), problem }
  }

  let cartId: string | undefined
  try {
    const cart = await buildRunCart(container, {
      customerId: order.customer_id,
      regionId: order.region_id,
      currencyCode: order.currency_code,
      shippingAddress: order.shipping_address as Record<string, unknown>,
      lines,
      metadata: { [RUN_ESTIMATE_METADATA_KEY]: true },
    })
    cartId = cart.id
    return {
      lines,
      total: await cartTotal(container, cart.id),
      problem: cart.shippingAmount > 0 ? ESTIMATE_PROBLEMS.shipping : null,
    }
  } catch (error) {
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
