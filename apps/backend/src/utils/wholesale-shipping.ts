import { isSampleProduct } from "./wholesale-samples"

/**
 * Standard shipping for wholesale carts, in dollars per currency. Placeholders
 * until the carrier quotes are in (owner, 2026-12-02); change them here and
 * rerun the release script.
 */
export const WHOLESALE_SHIPPING = {
  /** A cart with only the free sample box. */
  sampleOnly: { usd: 10, cad: 12 },
  /** Any other cart below the free threshold. */
  standard: { usd: 15, cad: 18 },
  /** Item total at or above which standard shipping is free. */
  freeOver: { usd: 250, cad: 350 },
} as const

export type ShippingCurrency = keyof typeof WHOLESALE_SHIPPING.standard

/** The pricing context attribute the shipping option's wholesale prices match on. */
export const SHIPPING_KIND_ATTRIBUTE = "wholesale_shipping_kind"

export const SHIPPING_KINDS = {
  /** A standing order run: always free. */
  standingOrder: "standing_order",
  /** A company's first order with a paid item: free. */
  firstOrder: "first_order",
  /** Only the free sample box: pays the sample rate. */
  sampleOnly: "sample_only",
  /** Everything else: the standard rate, free over the threshold. */
  standard: "standard",
} as const

export type ShippingKind = (typeof SHIPPING_KINDS)[keyof typeof SHIPPING_KINDS]

/**
 * Which wholesale shipping prices apply to a cart. The kinds exclude each
 * other, so exactly one set of prices can match.
 */
export const wholesaleShippingKind = ({
  standingOrder,
  itemTotal,
  hasPaidOrder,
}: {
  standingOrder: boolean
  itemTotal: number
  /** The company already has an order with a paid item that wasn't canceled. */
  hasPaidOrder: boolean
}): ShippingKind => {
  if (standingOrder) {
    return SHIPPING_KINDS.standingOrder
  }
  if (!(itemTotal > 0)) {
    return SHIPPING_KINDS.sampleOnly
  }
  return hasPaidOrder ? SHIPPING_KINDS.standard : SHIPPING_KINDS.firstOrder
}

/**
 * Standing order carts, and the carts that only estimate one, carry cart
 * metadata keys written by the run worker. The store API strips that prefix
 * from buyer input, so a buyer cannot claim it.
 */
export const STANDING_ORDER_METADATA_PREFIX = "standing_order_run"

export const isStandingOrderCart = (
  metadata: Record<string, unknown> | null | undefined,
): boolean =>
  Object.keys(metadata ?? {}).some((key) =>
    key.startsWith(STANDING_ORDER_METADATA_PREFIX),
  )

type OrderFacts = {
  status?: string | null
  sales_channel_id?: string | null
  items?:
    | ({ product?: { metadata?: Record<string, unknown> | null } | null } | null)[]
    | null
}

/**
 * Whether any of the orders is a wholesale order that wasn't canceled and held
 * something other than the free sample box. A sample-only order doesn't count,
 * so a company that took its sample still gets its first paid order shipped free.
 */
export const hasPaidWholesaleOrder = (
  orders: readonly OrderFacts[],
  wholesaleChannelId: string,
): boolean =>
  orders.some(
    (order) =>
      order.status !== "canceled" &&
      order.sales_channel_id === wholesaleChannelId &&
      (order.items ?? []).some((item) => item && !isSampleProduct(item.product)),
  )
