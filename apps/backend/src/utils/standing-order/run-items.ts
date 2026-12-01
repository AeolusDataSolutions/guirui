import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { confirmVariantInventoryWorkflow } from "@medusajs/medusa/core-flows"
import { isWholesaleChannel } from "../wholesale"
import { priceBreaksFor } from "../wholesale-price-breaks-query"
import { isSampleProduct } from "../wholesale-samples"
import { percentOff, unitPrice } from "./pricing"
import { wholesaleChannelId, type RunCartLine } from "./run-cart"

/** Why the items of a run cannot ship. */
export const ITEM_PROBLEMS = {
  empty: "There are no items to ship.",
  unavailable: "An item is not for sale to wholesale buyers.",
  unpriced: "An item has no wholesale price.",
  stock: "There is not enough stock.",
  shipping: "Shipping is not free.",
} as const

export type RunItem = { variant_id: string; quantity: number }

/** The part of a standing order that prices its items. */
export type PricedOrder = {
  customer_id: string
  region_id: string
  currency_code: string
  items: readonly (RunItem & { held_amount?: unknown; held_until?: string | null })[]
}

/** What Medusa needs to know about a variant to check its stock. */
const STOCK_FIELDS = [
  "id",
  "manage_inventory",
  "allow_backorder",
  "inventory_items.inventory_item_id",
  "inventory_items.variant_id",
  "inventory_items.required_quantity",
  "inventory_items.inventory.location_levels.stocked_quantity",
  "inventory_items.inventory.location_levels.reserved_quantity",
  "inventory_items.inventory.location_levels.raw_stocked_quantity",
  "inventory_items.inventory.location_levels.raw_reserved_quantity",
  "inventory_items.inventory.location_levels.location_id",
  "inventory_items.inventory.location_levels.stock_locations.id",
  "inventory_items.inventory.location_levels.stock_locations.name",
  "inventory_items.inventory.location_levels.stock_locations.sales_channels.id",
  "inventory_items.inventory.location_levels.stock_locations.sales_channels.name",
]

/** Adds the quantities of lines that name the same variant. */
const merged = (items: readonly RunItem[]): RunItem[] => {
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
export const isStockError = (error: unknown): boolean => {
  // Workflows rebuild errors, so match the fields rather than the class.
  const { type, code, message } = (error ?? {}) as Record<string, unknown>
  return (
    code === MedusaError.Codes.INSUFFICIENT_INVENTORY ||
    (type === MedusaError.Types.INVALID_DATA &&
      /stock location|inventory items/i.test(String(message)))
  )
}

/** The check a cart goes through, without a cart. */
async function hasStock(container: MedusaContainer, items: readonly RunItem[]): Promise<boolean> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: STOCK_FIELDS,
    filters: { id: items.map(({ variant_id }) => variant_id) },
  })
  try {
    await confirmVariantInventoryWorkflow(container).run({
      input: {
        sales_channel_id: await wholesaleChannelId(container),
        variants: variants as never,
        items: items.map((item) => ({ ...item })),
      },
    })
    return true
  } catch (error) {
    if (isStockError(error)) {
      return false
    }
    throw error
  }
}

/**
 * The priced lines for `items` on a date, and why they cannot ship, if so: an
 * unpublished, non-Wholesale or sample variant, no price, or too little stock.
 * Used by the estimate a buyer is told and by the run that charges it, so the
 * two agree. A held price applies only when the same variant is on the order at
 * a quantity no greater than this one.
 */
export async function checkRunItems(
  container: MedusaContainer,
  order: PricedOrder,
  items: readonly RunItem[],
  on: string,
): Promise<{ lines: RunCartLine[]; problem: string | null }> {
  const requested = merged(items)
  if (!requested.length) {
    return { lines: [], problem: ITEM_PROBLEMS.empty }
  }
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
      problem ??= ITEM_PROBLEMS.unavailable
    } else if (unit === null) {
      problem ??= ITEM_PROBLEMS.unpriced
    } else {
      lines.push({ variant_id, quantity, unit })
    }
  }
  if (!problem && !(await hasStock(container, requested))) {
    problem = ITEM_PROBLEMS.stock
  }
  return { lines, problem }
}
