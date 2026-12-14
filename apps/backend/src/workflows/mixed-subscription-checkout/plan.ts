import { MedusaError } from "@medusajs/framework/utils"
import { retailSubscriptionSkus, starterRefillSkus } from "../../utils/retail-subscription-skus"

export type SubscriptionLineItem = {
  id: string
  quantity?: number | { toString(): string } | null
  metadata?: Record<string, unknown> | null
  variant?: {
    id?: string | null
    sku?: string | null
    title?: string | null
    product?: { id?: string | null; title?: string | null } | null
  } | null
}

export type SubscriptionCart = {
  id?: string
  region_id?: string | null
  items?: SubscriptionLineItem[] | null
  payment_collection?: { payment_sessions?: { provider_id?: string | null }[] | null } | null
}

export type SubscriptionFrequency = {
  interval: "week" | "month" | "year"
  value: number
}

export type MixedCartPlan = {
  subscriptionItems: SubscriptionLineItem[]
  oneTimeItems: SubscriptionLineItem[]
}

export type ExistingSubscription = {
  id: string
  metadata?: Record<string, unknown> | null
}

export type PlannedSubscriptionLine = {
  item: SubscriptionLineItem
  ordinal: number
  existing: ExistingSubscription | null
}

const FREQUENCY_INTERVALS = ["week", "month", "year"]

function invalid(message: string): never {
  throw new MedusaError(MedusaError.Types.INVALID_DATA, message)
}

export function isSubscriptionItem(item: { metadata?: Record<string, unknown> | null }): boolean {
  return item.metadata?.is_subscription === true || item.metadata?.is_subscription === "true"
}

export function isMixedSubscriptionCart(cart: SubscriptionCart): boolean {
  const items = cart.items ?? []
  const subscriptionCount = items.filter(isSubscriptionItem).length
  return subscriptionCount > 0 && (subscriptionCount > 1 || items.length !== subscriptionCount)
}

/**
 * Pure shape check for a mixed cart. Per-line offer, price and shipping rules
 * stay in assertEnrollment so this planner cannot drift from the single-line
 * path.
 */
export function planMixedSubscriptionCart(
  cart: SubscriptionCart,
  options: { tinRefillEnabled?: boolean } = {}
): MixedCartPlan {
  const items = cart.items ?? []
  const subscriptionItems = items.filter(isSubscriptionItem)
  if (!subscriptionItems.length) invalid("Subscription checkout requires at least one subscription line")
  if (!cart.region_id) invalid("Subscription region is unavailable")

  for (const item of subscriptionItems) {
    if (Number(item.quantity) !== 1) invalid("Subscription checkout requires quantity 1")
    const sku = item.variant?.sku ?? ""
    if (!item.variant?.id || !item.variant?.product?.id || !retailSubscriptionSkus.has(sku)) {
      invalid("Subscription product is unavailable")
    }
    if (starterRefillSkus[sku] && options.tinRefillEnabled !== true) invalid("Subscription product is unavailable")
    readFrequency(item.metadata)
  }

  const providers = new Set(
    (cart.payment_collection?.payment_sessions ?? [])
      .map((session) => session.provider_id)
      .filter((provider): provider is string => Boolean(provider))
  )
  if (providers.size > 1) invalid("Subscription checkout requires one payment provider")

  return {
    subscriptionItems,
    oneTimeItems: items.filter((item) => !isSubscriptionItem(item)),
  }
}

export function readFrequency(metadata?: Record<string, unknown> | null): SubscriptionFrequency {
  const interval = metadata?.frequency_interval
  if (typeof interval !== "string" || !FREQUENCY_INTERVALS.includes(interval)) {
    invalid("Subscription line item metadata must include a valid 'frequency_interval'")
  }
  const raw = metadata?.frequency_value
  const value = typeof raw === "number" ? raw : typeof raw === "string" ? Number.parseInt(raw, 10) : Number.NaN
  if (!Number.isInteger(value) || value <= 0) {
    invalid("Subscription line item metadata must include a positive integer 'frequency_value'")
  }
  return { interval: interval as SubscriptionFrequency["interval"], value }
}

export function buildSubscriptionReference(base: string, ordinal: number): string {
  const normalized = base.trim()
  if (!normalized) invalid("Subscription reference base is required")
  if (!Number.isInteger(ordinal) || ordinal < 0) invalid("Subscription reference ordinal must be a non-negative integer")
  return ordinal === 0 ? normalized : `${normalized}-${ordinal + 1}`
}

export function subscriptionBaseFromOrderCode(code: unknown): string | null {
  if (typeof code !== "string") return null
  const match = /^GR-(.+)$/i.exec(code.trim())
  return match?.[1] ? `SUB-${match[1].toUpperCase()}` : null
}

export function fallbackSubscriptionBase(orderDisplayId: unknown, orderId: string): string {
  return `SUB-${orderDisplayId !== null && orderDisplayId !== undefined ? String(orderDisplayId) : orderId}`
}

export function planSubscriptionCreation(
  lines: SubscriptionLineItem[],
  existingSubscriptions: ExistingSubscription[],
  orderId: string
): PlannedSubscriptionLine[] {
  const forOrder = existingSubscriptions.filter((subscription) => String(subscription.metadata?.source_order_id ?? "") === orderId)
  const byLine = new Map<string, ExistingSubscription>()
  for (const subscription of forOrder) {
    const lineItemId = subscription.metadata?.source_line_item_id
    if (typeof lineItemId === "string" && lineItemId) byLine.set(lineItemId, subscription)
  }
  const legacy = forOrder.find((subscription) => !subscription.metadata?.source_line_item_id)

  return lines.map((item, ordinal) => ({
    item,
    ordinal,
    // The add-on's own record step predates line ids: a single subscription
    // started from the same order is that line, never a second one.
    existing: byLine.get(item.id) ?? (lines.length === 1 ? legacy ?? null : null),
  }))
}

export type RenewalTemplateOrder = {
  id: string
  customer_id?: string | null
  email?: string | null
  region_id?: string | null
  currency_code?: string | null
  sales_channel_id?: string | null
  shipping_address?: Record<string, unknown> | null
  billing_address?: Record<string, unknown> | null
}

export type RenewalTemplateCartInput = {
  cart: {
    region_id: string
    currency_code: string
    customer_id: string
    email?: string
    sales_channel_id: string
    shipping_address?: Record<string, unknown>
    billing_address?: Record<string, unknown>
    metadata: { renewal_template: true; source_order_id: string; source_line_item_id: string }
  }
  item: { variant_id: string; quantity: 1; metadata: Record<string, unknown> }
}

export function buildRenewalTemplateCartInput(input: {
  order: RenewalTemplateOrder
  lineItemId: string
  lineMetadata?: Record<string, unknown> | null
  renewalVariantId: string
}): RenewalTemplateCartInput {
  const { order, lineItemId, lineMetadata, renewalVariantId } = input
  if (!order.id || !order.region_id || !order.currency_code || !order.customer_id || !order.sales_channel_id) {
    invalid("Renewal template cart requires the order's region, currency, customer and sales channel")
  }

  return {
    cart: {
      region_id: order.region_id,
      currency_code: order.currency_code,
      customer_id: order.customer_id,
      email: order.email ?? undefined,
      sales_channel_id: order.sales_channel_id,
      shipping_address: toCartAddress(order.shipping_address),
      billing_address: toCartAddress(order.billing_address),
      metadata: { renewal_template: true, source_order_id: order.id, source_line_item_id: lineItemId },
    },
    item: {
      variant_id: renewalVariantId,
      quantity: 1,
      metadata: { ...(lineMetadata ?? {}), is_subscription: true },
    },
  }
}

function toCartAddress(address?: Record<string, unknown> | null): Record<string, unknown> | undefined {
  if (!address) return undefined
  const keys = ["first_name", "last_name", "company", "address_1", "address_2", "city", "province", "postal_code", "country_code", "phone"]
  return Object.fromEntries(keys.filter((key) => address[key] !== undefined && address[key] !== null).map((key) => [key, address[key]]))
}
