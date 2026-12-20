/**
 * Turns a raw order (as query.graph returns it) into the plain facts the label
 * code needs. Amounts and quantities may arrive as numbers, numeric strings or
 * BigNumber objects; all become plain numbers here.
 */

export type OrderAddressFacts = {
  first_name: string
  last_name: string
  company: string
  address_1: string
  address_2: string
  city: string
  province: string
  postal_code: string
  country_code: string
}

export type LineFacts = {
  id: string
  title: string
  sku: string
  quantity: number
  unfulfilled: number
  /** Unit value after discounts, before tax. */
  paid_unit: number
  list_unit: number
  /** Declared value for a free item, from product metadata. Null when not set. */
  customs_unit: number | null
  weight_g: number | null
  hs_code: string
  origin_country: string
  profile_id: string | null
  requires_shipping: boolean
}

export type OrderFacts = {
  id: string
  status: string
  currency_code: string
  email: string
  address: OrderAddressFacts
  items: LineFacts[]
}

export const ORDER_FACT_FIELDS = [
  "id",
  "status",
  "currency_code",
  "email",
  // Medusa fills in the item totals below only when an order total is asked for.
  "discount_total",
  "shipping_address.*",
  "items.id",
  "items.title",
  "items.product_title",
  "items.variant_sku",
  "items.quantity",
  "items.unit_price",
  "items.subtotal",
  "items.discount_subtotal",
  "items.requires_shipping",
  "items.detail.fulfilled_quantity",
  "items.variant.sku",
  "items.variant.weight",
  "items.variant.hs_code",
  "items.variant.origin_country",
  "items.variant.product.title",
  "items.variant.product.hs_code",
  "items.variant.product.origin_country",
  "items.variant.product.shipping_profile.id",
  "items.variant.product.metadata",
]

type Raw = Record<string, any>

/** A plain number from a number, numeric string or BigNumber-like value. NaN if none. */
export function toNumber(value: unknown): number {
  if (typeof value === "number") {
    return value
  }
  if (typeof value === "string") {
    return value.trim() === "" ? NaN : Number(value)
  }
  if (value && typeof value === "object") {
    const big = value as Raw
    if (typeof big.toNumber === "function") {
      return Number(big.toNumber())
    }
    for (const key of ["numeric_", "numeric", "value"]) {
      if (big[key] !== undefined && big[key] !== value) {
        return toNumber(big[key])
      }
    }
  }
  return NaN
}

const finiteOrZero = (value: unknown): number => {
  const number = toNumber(value)
  return Number.isFinite(number) ? number : 0
}

const text = (value: unknown): string =>
  typeof value === "string" ? value.trim() : ""

const toAddress = (raw: Raw | null | undefined): OrderAddressFacts => ({
  first_name: text(raw?.first_name),
  last_name: text(raw?.last_name),
  company: text(raw?.company),
  address_1: text(raw?.address_1),
  address_2: text(raw?.address_2),
  city: text(raw?.city),
  province: text(raw?.province),
  postal_code: text(raw?.postal_code),
  country_code: text(raw?.country_code).toLowerCase(),
})

/** product.metadata.customs_value is { usd, cad }; this is the one for the currency. */
function customsUnit(metadata: unknown, currency: string): number | null {
  const table = (metadata as Raw | null | undefined)?.customs_value
  if (!table || typeof table !== "object") {
    return null
  }
  const value = toNumber((table as Raw)[currency])
  return Number.isFinite(value) && value > 0 ? value : null
}

function toLine(raw: Raw, currency: string): LineFacts {
  const quantity = finiteOrZero(raw.quantity)
  const fulfilled = finiteOrZero(raw.detail?.fulfilled_quantity)
  const subtotal = finiteOrZero(raw.subtotal)
  const discount = finiteOrZero(raw.discount_subtotal)
  const variant = raw.variant ?? {}
  const product = variant.product ?? {}
  const weight = toNumber(variant.weight)
  return {
    id: String(raw.id),
    title: text(product.title) || text(raw.product_title) || text(raw.title),
    sku: text(variant.sku) || text(raw.variant_sku),
    quantity,
    unfulfilled: Math.max(quantity - fulfilled, 0),
    paid_unit: quantity > 0 ? (subtotal - discount) / quantity : 0,
    list_unit: finiteOrZero(raw.unit_price),
    customs_unit: customsUnit(product.metadata, currency),
    weight_g: Number.isFinite(weight) && weight > 0 ? weight : null,
    hs_code: text(variant.hs_code) || text(product.hs_code),
    origin_country: text(variant.origin_country) || text(product.origin_country),
    profile_id: product.shipping_profile?.id ?? null,
    requires_shipping: raw.requires_shipping !== false,
  }
}

export function toOrderFacts(raw: Raw): OrderFacts {
  const currency = text(raw.currency_code).toLowerCase()
  return {
    id: String(raw.id),
    status: text(raw.status),
    currency_code: currency,
    email: text(raw.email),
    address: toAddress(raw.shipping_address),
    items: (raw.items ?? []).filter(Boolean).map((item: Raw) => toLine(item, currency)),
  }
}
