import { isSampleProduct } from "./wholesale-samples"

/**
 * Standard shipping for wholesale carts, in dollars per currency:
 * US Standard Ground Shipping ($13.65 flat) and Canada Standard Ground Shipping
 * ($15.95 CAD flat), free above the wholesale order threshold.
 */
export const WHOLESALE_SHIPPING = {
  /** A cart with only the free sample box. */
  sampleOnly: { usd: 13.65, cad: 15.95 },
  /** Any other cart below the free threshold. */
  standard: { usd: 13.65, cad: 15.95 },
  /** Item total at or above which standard shipping is free. */
  freeOver: { usd: 250, cad: 350 },
} as const

export type ShippingCurrency = keyof typeof WHOLESALE_SHIPPING.standard

/** The pricing context attribute the shipping option's wholesale prices match on. */
export const SHIPPING_KIND_ATTRIBUTE = "wholesale_shipping_kind"

/** The shipping option rule attribute selecting US vs. Canada wholesale carrier. */
export const WHOLESALE_COUNTRY_ATTRIBUTE = "wholesale_shipping_country"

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

export const ALL_WHOLESALE_KINDS: readonly ShippingKind[] = Object.values(SHIPPING_KINDS)

export const WHOLESALE_CARRIER_OPTIONS = {
  us: {
    country: "us",
    currency: "usd" as ShippingCurrency,
    name: "Standard Ground Shipping",
    type: {
      label: "Standard Ground Shipping",
      description: "Flat-rate US wholesale ground parcel.",
      code: "wholesale-us-standard",
    },
  },
  ca: {
    country: "ca",
    currency: "cad" as ShippingCurrency,
    name: "Standard Ground Shipping",
    type: {
      label: "Standard Ground Shipping",
      description: "Flat-rate Canada wholesale standard parcel.",
      code: "wholesale-ca-standard",
    },
  },
} as const

export const wholesaleShippingCountry = ({
  countryCode,
  currencyCode,
}: {
  countryCode?: string | null
  currencyCode?: string | null
}): "us" | "ca" => {
  const code = countryCode?.trim().toLowerCase()
  if (code === "ca") return "ca"
  if (code === "us") return "us"
  return currencyCode?.trim().toLowerCase() === "cad" ? "ca" : "us"
}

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
