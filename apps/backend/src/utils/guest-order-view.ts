import { trackingUrl } from "./tracking"

/**
 * Pure mapping from a query.graph order to the guest-facing view used by
 * GET /store/order-links/:token. The allow-list lives here: anything not copied
 * below (order id, email, phone, street lines, customer id, payment collections)
 * never leaves the server through this route. The order id is the guest's
 * access secret, so the view must not carry it back to the browser.
 */

export const GUEST_ORDER_FIELDS = [
  "id",
  "display_id",
  "created_at",
  "status",
  "currency_code",
  "email",
  "customer_id",
  "subtotal",
  "shipping_total",
  "tax_total",
  "discount_total",
  "total",
  "items.*",
  "items.detail.*",
  "fulfillments.*",
  "fulfillments.labels.*",
  "shipping_address.*",
  "payment_collections.*",
]

type Money = number | string | null | undefined
type DateInput = Date | string | null | undefined

export type GuestLabelInput = {
  tracking_number?: string | null
  tracking_url?: string | null
} | null

export type GuestItemDetailInput = {
  fulfilled_quantity?: Money
  return_requested_quantity?: Money
} | null

export type GuestItemInput = {
  id: string
  product_id?: string | null
  product_title?: string | null
  product_handle?: string | null
  variant_title?: string | null
  thumbnail?: string | null
  quantity: number | string
  unit_price?: Money
  total?: Money
  variant_sku?: string | null
  detail?: GuestItemDetailInput
} | null

export type GuestFulfillmentInput = {
  id: string
  shipped_at?: DateInput
  delivered_at?: DateInput
  canceled_at?: DateInput
  labels?: (GuestLabelInput | undefined)[] | null
}

export type GuestAddressInput = {
  first_name?: string | null
  last_name?: string | null
  address_1?: string | null
  address_2?: string | null
  phone?: string | null
  city?: string | null
  province?: string | null
  postal_code?: string | null
  country_code?: string | null
} | null | undefined

export type GuestOrderInput = {
  id: string
  /** Medusa's generated query types give display_id as a string; both are accepted. */
  display_id?: number | string | null
  created_at?: DateInput
  status?: string | null
  fulfillment_status?: string | null
  payment_status?: string | null
  currency_code?: string | null
  email?: string | null
  customer_id?: string | null
  subtotal?: Money
  shipping_total?: Money
  tax_total?: Money
  discount_total?: Money
  total?: Money
  items?: GuestItemInput[] | null
  fulfillments?: (GuestFulfillmentInput | null | undefined)[] | null
  shipping_address?: GuestAddressInput
}

export type GuestLabelView = { tracking_number: string | null; tracking_url: string | null }

export type GuestItemView = {
  id: string
  product_id: string | null
  product_title: string | null
  product_handle: string | null
  variant_title: string | null
  thumbnail: string | null
  quantity: number
  unit_price: number
  total: number
  returnable_quantity: number
}

export type GuestOrderView = {
  display_id: number | null
  created_at: string | null
  status: string | null
  fulfillment_status: string | null
  payment_status: string | null
  currency_code: string | null
  country_code: string | null
  items: GuestItemView[]
  fulfillments: {
    id: string
    shipped_at: string | null
    delivered_at: string | null
    canceled_at: string | null
    labels: GuestLabelView[]
  }[]
  shipping_address: {
    first_name: string | null
    city: string | null
    province: string | null
    postal_code: string | null
    country_code: string | null
  } | null
  summary: {
    subtotal: number
    shipping_total: number
    tax_total: number
    discount_total: number
    total: number
  }
  reviewed_product_ids: string[]
}

export type OrderLinkBody =
  | {
      kind: "review"
      product_id: string
      order: GuestOrderView
    }
  | {
      kind: "help"
      order: GuestOrderView
      review_tokens: Record<string, string>
      return_shipping_option_id: string | null
    }

export type ReturnItemRequest = { id: string; quantity: number }

function toNumber(value: Money): number {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

function toDisplayId(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") {
    return null
  }
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function toIsoOrNull(value: DateInput): string | null {
  if (value === null || value === undefined || value === "") {
    return null
  }
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function nonNull<T>(values: (T | null | undefined)[] | null | undefined): T[] {
  return (values ?? []).filter((value): value is T => value != null)
}

/** Items the guest may still return: fulfilled minus already requested, never negative. */
export function returnableQuantity(item: GuestItemInput): number {
  if (!item) {
    return 0
  }
  const fulfilled = toNumber(item.detail?.fulfilled_quantity)
  const requested = toNumber(item.detail?.return_requested_quantity)
  return Math.max(0, fulfilled - requested)
}

function toItemView(item: NonNullable<GuestItemInput>): GuestItemView {
  return {
    id: item.id,
    product_id: item.product_id ?? null,
    product_title: item.product_title ?? null,
    product_handle: item.product_handle ?? null,
    variant_title: item.variant_title ?? null,
    thumbnail: item.thumbnail ?? null,
    quantity: toNumber(item.quantity),
    unit_price: toNumber(item.unit_price),
    total: toNumber(item.total),
    returnable_quantity: returnableQuantity(item),
  }
}

function toLabelView(label: NonNullable<GuestLabelInput>): GuestLabelView {
  const trackingNumber = label.tracking_number ?? null
  const url = trackingUrl({ tracking_number: trackingNumber, tracking_url: label.tracking_url })
  return { tracking_number: trackingNumber, tracking_url: url ?? null }
}

function toFulfillmentView(
  fulfillment: GuestFulfillmentInput
): GuestOrderView["fulfillments"][number] {
  return {
    id: fulfillment.id,
    shipped_at: toIsoOrNull(fulfillment.shipped_at),
    delivered_at: toIsoOrNull(fulfillment.delivered_at),
    canceled_at: toIsoOrNull(fulfillment.canceled_at),
    labels: nonNull(fulfillment.labels).map(toLabelView),
  }
}

function toAddressView(
  address: GuestAddressInput
): GuestOrderView["shipping_address"] {
  if (!address) {
    return null
  }
  return {
    first_name: address.first_name ?? null,
    city: address.city ?? null,
    province: address.province ?? null,
    postal_code: address.postal_code ?? null,
    country_code: address.country_code ? address.country_code.toUpperCase() : null,
  }
}

function uniqueIds(ids: string[]): string[] {
  return [...new Set(ids)]
}

/** Maps an order to the guest view. Pure: the caller supplies reviewed product ids. */
export function toGuestOrderView(
  order: GuestOrderInput,
  options: { reviewedProductIds: string[] }
): GuestOrderView {
  const address = toAddressView(order.shipping_address)
  return {
    display_id: toDisplayId(order.display_id),
    created_at: toIsoOrNull(order.created_at),
    status: order.status ?? null,
    fulfillment_status: order.fulfillment_status ?? null,
    payment_status: order.payment_status ?? null,
    currency_code: order.currency_code ?? null,
    country_code: address?.country_code ?? null,
    items: nonNull(order.items).map(toItemView),
    fulfillments: nonNull(order.fulfillments).map(toFulfillmentView),
    shipping_address: address,
    summary: {
      subtotal: toNumber(order.subtotal),
      shipping_total: toNumber(order.shipping_total),
      tax_total: toNumber(order.tax_total),
      discount_total: toNumber(order.discount_total),
      total: toNumber(order.total),
    },
    reviewed_product_ids: uniqueIds(options.reviewedProductIds),
  }
}

/**
 * Checks a requested return against the order. Returns a message for the first
 * problem, or null. Each item must belong to the order, be listed once, and have
 * a whole quantity between 1 and its returnable quantity.
 */
export function returnItemsError(
  order: GuestOrderInput,
  items: ReturnItemRequest[]
): string | null {
  if (items.length === 0) {
    return "Select the items you want to return"
  }
  const byId = new Map(nonNull(order.items).map((item) => [item.id, item] as const))
  const seen = new Set<string>()
  for (const requested of items) {
    const item = byId.get(requested.id)
    if (!item) {
      return "Select items from this order"
    }
    if (seen.has(requested.id)) {
      return "Each item can be listed no more than once"
    }
    seen.add(requested.id)
    const limit = returnableQuantity(item)
    if (!Number.isInteger(requested.quantity) || requested.quantity < 1) {
      return "Return quantity must be a whole number of at least 1"
    }
    if (requested.quantity > limit) {
      return `Return quantity exceeds the ${limit} unit(s) available to return`
    }
  }
  return null
}

/** A fulfillment counts as shipped when it has a shipped_at and was not canceled. */
export function hasShipped(order: GuestOrderInput): boolean {
  return nonNull(order.fulfillments).some(
    (fulfillment) =>
      toIsoOrNull(fulfillment.shipped_at) !== null && toIsoOrNull(fulfillment.canceled_at) === null
  )
}

/** Distinct, non-empty product ids of the order's items, in item order. */
export function distinctProductIds(order: GuestOrderInput): string[] {
  const ids = nonNull(order.items)
    .map((item) => item.product_id)
    .filter((id): id is string => typeof id === "string" && id !== "")
  return uniqueIds(ids)
}

/**
 * Builds the JSON body of GET /store/order-links/:token. Review tokens are only
 * issued for help links once something has shipped, so the guest page can link
 * to the review form. `signReview` is injected so this stays pure.
 */
export function buildOrderLinkResponse(input: {
  link: { kind: "review"; productId: string } | { kind: "help" }
  order: GuestOrderInput
  reviewedProductIds: string[]
  signReview?: (productId: string) => string
  returnShippingOptionId?: string | null
}): OrderLinkBody {
  const view = toGuestOrderView(input.order, {
    reviewedProductIds: input.reviewedProductIds,
  })

  if (input.link.kind === "review") {
    return { kind: "review", product_id: input.link.productId, order: view }
  }

  const reviewTokens: Record<string, string> = {}
  if (hasShipped(input.order) && input.signReview) {
    for (const productId of distinctProductIds(input.order)) {
      reviewTokens[productId] = input.signReview(productId)
    }
  }

  return {
    kind: "help",
    order: view,
    review_tokens: reviewTokens,
    return_shipping_option_id: input.returnShippingOptionId ?? null,
  }
}
