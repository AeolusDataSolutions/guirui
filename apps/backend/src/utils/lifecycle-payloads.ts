import { createHash } from "crypto"
import { formatSubdivisionCode } from "./address"
import { starterRefillSkus } from "./retail-subscription-skus"
import { MathBN } from "@medusajs/framework/utils"
import type { EmailEventPayload, EmailEventsProfile } from "../email/payload"
import { flightItems } from "./flight-credit"
import { brewGuidePath, brewMethodFor } from "./brew-guide"
import { estimateDelivery } from "./delivery-estimate"
import { trackingUrl } from "./tracking"
import { formatOrderNumber } from "../modules/order-code/utils/format"
import {
  OrderLinkError,
  emailHash,
  helpUrl,
  reviewUrl,
  signHelpLink,
  signReviewLink,
  storefrontUrl,
  wholesaleUrl,
} from "./order-links"

/**
 * Pure builders for the order email payloads. Subscribers query the
 * plain records, call one builder and send the result. Builders never throw
 * because a URL cannot be built: the URL is omitted and a warning is logged once.
 */

export type Address = {
  first_name?: string | null
  last_name?: string | null
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  province?: string | null
  postal_code?: string | null
  country_code?: string | null
  phone?: string | null
}

export type LineItem = {
  id?: string
  product_id?: string | null
  variant_id?: string | null
  variant_sku?: string | null
  product_title?: string | null
  title?: string | null
  variant_title?: string | null
  product_handle?: string | null
  thumbnail?: string | null
  metadata?: Record<string, unknown> | null
  product?: { metadata?: Record<string, unknown> | null } | null
  quantity: number | string
  unit_price: number | string | null
}

export type Label = {
  tracking_number?: string | null
  tracking_url?: string | null
}

export type FulfillmentItem = {
  line_item_id?: string | null
  quantity?: number | string | null
  sku?: string | null
}

export type Fulfillment = {
  id: string
  shipped_at?: Date | string | null
  delivered_at?: Date | string | null
  labels?: (Label | null | undefined)[] | null
  items?: (FulfillmentItem | null | undefined)[] | null
}

export type OrderInput = {
  id: string
  display_id?: number | null
  order_code?: { code?: string | null } | null
  created_at?: Date | string | null
  email?: string | null
  currency_code?: string | null
  total?: number | string | null
  subtotal?: number | string | null
  item_subtotal?: number | string | null
  shipping_total?: number | string | null
  tax_total?: number | string | null
  discount_total?: number | string | null
  canceled_at?: Date | string | null
  items?: (LineItem | null | undefined)[] | null
  shipping_address?: Address | null
  billing_address?: Address | null
}

export type ReturnItemInput = {
  quantity: number | string
  reason?: { label?: string | null } | null
  item?: LineItem | null
}

export type ReturnInput = {
  id: string
  requested_at?: Date | string | null
  received_at?: Date | string | null
  items?: (ReturnItemInput | null | undefined)[] | null
}

export type ExchangeInput = {
  id: string
  additional_items?: ({ quantity: number | string; item?: LineItem | null } | null | undefined)[] | null
}

export type ClaimInput = {
  id: string
  type?: string | null
  claim_items?: (({ quantity: number | string; reason?: string | null; item?: LineItem | null }) | null | undefined)[] | null
}

export type RefundInput = {
  id: string
  amount: number | string | null
  created_at?: Date | string | null
}

export type StorefrontItem = {
  ProductID?: string
  ItemName?: string
  VariantName?: string
  SKU?: string
  Quantity: number
  ImageURL?: string
  ProductURL?: string
  ReviewURL?: string
  BrewGuideURL?: string
}

export const RESET_TOKEN_TTL_MINUTES = 15
const DEFAULT_COUNTRY = "us"
const FLIGHT_REVIEW_DELAY_DAYS = 7
const DEFAULT_REVIEW_DELAY_DAYS = 14
const COUNTRY_PATTERN = /^[a-z]{2}$/

const warnedKeys = new Set<string>()

/** Test helper: forgets which one-time warnings were already logged. */
export function resetLifecycleWarningsForTests(): void {
  warnedKeys.clear()
}

function warnOnce(key: string, message: string): void {
  if (warnedKeys.has(key)) {
    return
  }
  warnedKeys.add(key)
  console.warn(`[Lifecycle] ${message}`)
}

/** Lowercases a two-letter country code, otherwise falls back to "us". */
export function normalizeCountry(value: string | null | undefined): string {
  const cc = (value ?? "").trim().toLowerCase()
  return COUNTRY_PATTERN.test(cc) ? cc : DEFAULT_COUNTRY
}

function storefrontBase(): string | undefined {
  const base = process.env.STOREFRONT_URL?.trim().replace(/\/+$/, "")
  return base ? base : undefined
}

function pageUrl(path: string, countryCode: string, label: string): string | undefined {
  try {
    return storefrontUrl(path, countryCode)
  } catch {
    warnOnce(`storefront-url:${label}`, `${label} omitted: STOREFRONT_URL is not set`)
    return undefined
  }
}

export function wholesalePageUrl(path: string, countryCode: string, label: string): string | undefined {
  try {
    return wholesaleUrl(path, countryCode)
  } catch {
    warnOnce(`wholesale-url:${label}`, `${label} omitted: WHOLESALE_URL is not set`)
    return undefined
  }
}

function signedUrl(label: string, build: () => string): string | undefined {
  try {
    return build()
  } catch (error) {
    const reason = error instanceof OrderLinkError ? error.reason : "unavailable"
    warnOnce(`link:${label}:${reason}`, `${label} omitted: ${reason}`)
    return undefined
  }
}

function compact<T extends Record<string, unknown>>(record: T): T {
  return Object.fromEntries(
    Object.entries(record).filter(([, value]) => value !== undefined)
  ) as T
}

export function toMoney(value: number | string | null | undefined): number | undefined {
  if (value === null || value === undefined || value === "") {
    return undefined
  }
  const parsed = typeof value === "number" ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

function toQuantity(value: number | string | null | undefined): number {
  return Number(value) || 0
}

function toDate(value: Date | string | null | undefined): Date | undefined {
  if (value === null || value === undefined || value === "") {
    return undefined
  }
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date
}

function isoTime(value: Date | string | null | undefined): string | undefined {
  return toDate(value)?.toISOString()
}

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function countryOf(order: OrderInput): string {
  return normalizeCountry(order.shipping_address?.country_code)
}

function linesOf(order: OrderInput): LineItem[] {
  return (order.items ?? []).filter((item): item is LineItem => item != null)
}

function emailOf(order: OrderInput): string {
  return order.email ?? ""
}

/** One line in the shared item shape used across events. */
export function orderLine(
  item: LineItem,
  storefront: string | undefined,
  countryCode: string
): Record<string, unknown> {
  let productUrl: string | undefined
  if (item.product_handle) {
    if (storefront) {
      productUrl = `${storefront.replace(/\/+$/, "")}/${normalizeCountry(countryCode)}/products/${encodeURIComponent(item.product_handle)}`
    } else {
      warnOnce("storefront-url:product", "ProductURL omitted: STOREFRONT_URL is not set")
    }
  }

  return compact({
    ProductID: item.product_id ?? undefined,
    VariantID: item.variant_id ?? undefined,
    SKU: item.variant_sku ?? undefined,
    ItemName: item.product_title || item.title || undefined,
    VariantName: item.variant_title ?? undefined,
    Quantity: toQuantity(item.quantity),
    ItemPrice: toMoney(item.unit_price),
    ProductURL: productUrl,
    ImageURL: item.thumbnail ?? undefined,
  })
}

/** Properties shared by every order-scoped event. */
export function orderCommon(order: OrderInput): Record<string, unknown> {
  const countryCode = countryOf(order)
  const helpLink = signedUrl("help link", () =>
    helpUrl(signHelpLink({ orderId: order.id, email: emailOf(order) }), countryCode)
  )
  return compact({
    OrderId: order.id,
    OrderNumber: formatOrderNumber(order),
    Currency: order.currency_code ?? undefined,
    CountryCode: countryCode,
    HelpURL: helpLink,
  })
}

/** Recipient profile, names and phone from shipping first, then billing. */
export function profileOf(order: OrderInput): EmailEventsProfile {
  const shipping = order.shipping_address
  const billing = order.billing_address
  return compact({
    email: emailOf(order),
    first_name: shipping?.first_name || billing?.first_name || undefined,
    last_name: shipping?.last_name || billing?.last_name || undefined,
    phone_number: shipping?.phone || billing?.phone || undefined,
  }) as EmailEventsProfile
}

export function addressProperties(address: Address | null | undefined): Record<string, unknown> | undefined {
  if (!address) {
    return undefined
  }
  return compact({
    FirstName: address.first_name ?? undefined,
    LastName: address.last_name ?? undefined,
    Address1: address.address_1 ?? undefined,
    Address2: address.address_2 ?? undefined,
    City: address.city ?? undefined,
    Province: formatSubdivisionCode(address.province) || undefined,
    PostalCode: address.postal_code ?? undefined,
    CountryCode: address.country_code ?? undefined,
  })
}

function itemsOf(order: OrderInput): Record<string, unknown>[] {
  const base = storefrontBase()
  const countryCode = countryOf(order)
  return linesOf(order).map((line) => orderLine(line, base, countryCode))
}

function subscriptionCadence(item: LineItem): string | undefined {
  const metadata = item.metadata
  if (metadata?.is_subscription !== true && metadata?.is_subscription !== "true") return

  const interval = metadata.frequency_interval
  const raw = metadata.frequency_value
  const frequency = typeof raw === "string" ? Number(raw) : raw
  if (interval !== "week" && interval !== "month" && interval !== "year") return
  if (typeof frequency !== "number" || !Number.isSafeInteger(frequency) || frequency < 1) return

  return frequency === 1 ? `Every ${interval}` : `Every ${frequency} ${interval}s`
}

export function buildPlacedOrder(
  order: OrderInput,
  options: { isFirstOrder: boolean; flightCreditCode?: string | null }
): EmailEventPayload {
  const countryCode = countryOf(order)
  const base = storefrontBase()
  const items = linesOf(order).map<Record<string, unknown>>((item) => compact({
    ...orderLine(item, base, countryCode),
    SubscriptionCadence: subscriptionCadence(item),
    FutureDeliveries: subscriptionCadence(item) && starterRefillSkus[item.variant_sku ?? ""] ? "30g Refill" : undefined,
  }))
  const subscriptionUrl = items.some((item) => item.SubscriptionCadence)
    ? pageUrl("/account/subscriptions", countryCode, "SubscriptionManagementURL")
    : undefined
  const returnsPolicy = pageUrl("/policies/returns", countryCode, "ReturnsPolicyURL")
  const brewGuide = pageUrl("/brew", countryCode, "BrewGuideURL")

  return {
    metricName: "Placed Order",
    profile: profileOf(order),
    properties: compact({
      ...orderCommon(order),
      Items: items,
      ItemNames: items.map((item) => item.ItemName),
      SKUs: items.map((item) => item.SKU),
      ItemCount: items.reduce<number>((sum, item) => sum + ((item.Quantity as number) || 1), 0),
      TotalValue: toMoney(order.total),
      Subtotal: toMoney(order.item_subtotal ?? order.subtotal),
      ShippingTotal: toMoney(order.shipping_total),
      TaxTotal: toMoney(order.tax_total),
      DiscountTotal: toMoney(order.discount_total),
      ShippingAddress: addressProperties(order.shipping_address),
      IsFirstOrder: options.isFirstOrder,
      FlightCreditCode: options.flightCreditCode || undefined,
      ReturnsPolicyURL: returnsPolicy,
      BrewGuideURL: brewGuide,
      SubscriptionManagementURL: subscriptionUrl,
    }),
    value: toMoney(order.total),
    uniqueId: order.id,
  }
}

export function buildOrderedProducts(order: OrderInput): EmailEventPayload[] {
  const base = storefrontBase()
  const countryCode = countryOf(order)
  return linesOf(order).map((line, index) => {
    const item = orderLine(line, base, countryCode)
    return {
      metricName: "Ordered Product",
      profile: { email: emailOf(order) },
      properties: { OrderId: order.id, ...item },
      value: MathBN.convert(MathBN.mult(toMoney(line.unit_price) ?? 0, toQuantity(line.quantity))).toNumber(),
      uniqueId: `${order.id}-${index}`,
    }
  })
}

export function buildCanceledOrder(order: OrderInput): EmailEventPayload {
  const items = itemsOf(order)
  return {
    metricName: "Canceled Order",
    profile: profileOf(order),
    properties: compact({
      ...orderCommon(order),
      Items: items,
      ItemNames: items.map((item) => item.ItemName),
      ItemCount: items.reduce<number>((sum, item) => sum + ((item.Quantity as number) || 1), 0),
      CanceledAt: isoTime(order.canceled_at),
    }),
    uniqueId: `canceled-${order.id}`,
  }
}

/** Line items in the fulfillment, or every order line when the fulfillment lists none. */
function fulfillmentLines(order: OrderInput, fulfillment: Fulfillment): LineItem[] {
  const all = linesOf(order)
  const fulfillmentItems = (fulfillment.items ?? []).filter(
    (item): item is FulfillmentItem => item != null
  )
  if (fulfillmentItems.length === 0) {
    return all
  }
  const lineIds = new Set(
    fulfillmentItems.map((item) => item.line_item_id).filter((id): id is string => Boolean(id))
  )
  return all.filter((line) => line.id !== undefined && lineIds.has(line.id))
}

function reviewUrlFor(
  order: OrderInput,
  productId: string,
  cache: Map<string, string | undefined>
): string | undefined {
  if (!cache.has(productId)) {
    const countryCode = countryOf(order)
    cache.set(
      productId,
      signedUrl("review link", () =>
        reviewUrl(
          signReviewLink({ orderId: order.id, productId, email: emailOf(order) }),
          countryCode
        )
      )
    )
  }
  return cache.get(productId)
}

function hasSkuSuffix(lines: LineItem[], suffix: string): boolean {
  return lines.some((line) => (line.variant_sku ?? "").endsWith(suffix))
}

/** Legacy kits can still ship on existing orders. Match their contents by SKU prefix. */
const KIT_SKUS_WITH_TIN = ["GR-KIT-RS-", "GR-KIT-TR-"] // Ritual Starter, Tin + Refill
const KIT_SKUS_WITH_POUCH = ["GR-KIT-TR-"] // Tin + Refill

function hasSkuPrefix(lines: LineItem[], prefixes: string[]): boolean {
  return lines.some((line) =>
    prefixes.some((prefix) => (line.variant_sku ?? "").startsWith(prefix))
  )
}

/** Shipping-event item shape: one review link per distinct product. */
function storefrontItems(order: OrderInput, lines: LineItem[]): StorefrontItem[] {
  const base = storefrontBase()
  const countryCode = countryOf(order)
  const cache = new Map<string, string | undefined>()
  return lines.map((line) => {
    const item = orderLine(line, base, countryCode)
    const reviewLink = line.product_id ? reviewUrlFor(order, line.product_id, cache) : undefined
    return compact({
      ProductID: item.ProductID as string | undefined,
      ItemName: item.ItemName as string | undefined,
      VariantName: item.VariantName as string | undefined,
      SKU: item.SKU as string | undefined,
      Quantity: item.Quantity as number,
      ImageURL: item.ImageURL as string | undefined,
      ProductURL: item.ProductURL as string | undefined,
      ReviewURL: reviewLink,
      BrewGuideURL: pageUrl(brewGuidePath(line.product?.metadata), countryCode, "BrewGuideURL"),
    }) as StorefrontItem
  })
}

/** The first item whose product maps to a brewing method, else the /brew hub. */
function orderBrewGuideUrl(order: OrderInput, lines: LineItem[]): string | undefined {
  const match = lines.find((line) => brewMethodFor(line.product?.metadata) !== null)
  return pageUrl(brewGuidePath(match?.product?.metadata), countryOf(order), "BrewGuideURL")
}

function productFlags(lines: LineItem[]): Record<string, unknown> {
  const isFlight = flightItems(lines).length > 0
  return {
    IsFlight: isFlight,
    HasTin: hasSkuSuffix(lines, "-T30") || hasSkuPrefix(lines, KIT_SKUS_WITH_TIN),
    HasPouch: hasSkuSuffix(lines, "-P100") || hasSkuPrefix(lines, KIT_SKUS_WITH_POUCH),
    HasSticks: hasSkuSuffix(lines, "-S12"),
  }
}

export function buildShippedOrder(
  order: OrderInput,
  fulfillment: Fulfillment,
  now: Date = new Date()
): EmailEventPayload {
  const shippedAt = toDate(fulfillment.shipped_at) ?? now
  const countryCode = countryOf(order)
  const lines = fulfillmentLines(order, fulfillment)
  const labels = (fulfillment.labels ?? []).filter((label): label is Label => label != null)
  const tracking = labels.map((label) => ({
    Number: label.tracking_number ?? undefined,
    URL: trackingUrl(label),
  }))
  const window = estimateDelivery(shippedAt, countryCode)
  const flags = productFlags(lines)

  return {
    metricName: "Shipped Order",
    profile: profileOf(order),
    properties: compact({
      ...orderCommon(order),
      FulfillmentId: fulfillment.id,
      ShippedAt: shippedAt.toISOString(),
      Tracking: tracking,
      TrackingNumber: tracking[0]?.Number,
      TrackingURL: tracking[0]?.URL,
      EstimatedDeliveryFrom: isoDay(window.from),
      EstimatedDeliveryTo: isoDay(window.to),
      Items: storefrontItems(order, lines),
      BrewGuideURL: orderBrewGuideUrl(order, lines),
      ...flags,
      ReviewDelayDays: flags.IsFlight ? FLIGHT_REVIEW_DELAY_DAYS : DEFAULT_REVIEW_DELAY_DAYS,
    }),
    uniqueId: `shipped-${fulfillment.id}`,
  }
}

export function buildDeliveredOrder(
  order: OrderInput,
  fulfillment: Fulfillment,
  now: Date = new Date()
): EmailEventPayload {
  const deliveredAt = toDate(fulfillment.delivered_at) ?? now
  const lines = fulfillmentLines(order, fulfillment)
  return {
    metricName: "Delivered Order",
    profile: profileOf(order),
    properties: compact({
      ...orderCommon(order),
      FulfillmentId: fulfillment.id,
      DeliveredAt: deliveredAt.toISOString(),
      ShippingAddress: addressProperties(order.shipping_address),
      Items: storefrontItems(order, lines),
      BrewGuideURL: orderBrewGuideUrl(order, lines),
      ...productFlags(lines),
    }),
    uniqueId: `delivered-${fulfillment.id}`,
  }
}

function returnItems(ret: ReturnInput): Record<string, unknown>[] {
  return (ret.items ?? [])
    .filter((entry): entry is ReturnItemInput => entry != null)
    .map((entry) =>
      compact({
        ItemName: entry.item?.product_title || entry.item?.title || undefined,
        SKU: entry.item?.variant_sku ?? undefined,
        Quantity: toQuantity(entry.quantity),
        Reason: entry.reason?.label ?? undefined,
      })
    )
}

export function buildReturnRequested(order: OrderInput, ret: ReturnInput): EmailEventPayload {
  return {
    metricName: "Return Requested",
    profile: profileOf(order),
    properties: compact({
      ...orderCommon(order),
      ReturnId: ret.id,
      ReturnRequestedAt: isoTime(ret.requested_at),
      ReturnItems: returnItems(ret),
    }),
    uniqueId: `return-requested-${ret.id}`,
  }
}

export function buildReturnReceived(order: OrderInput, ret: ReturnInput): EmailEventPayload {
  return {
    metricName: "Return Received",
    profile: profileOf(order),
    properties: compact({
      ...orderCommon(order),
      ReturnId: ret.id,
      ReceivedAt: isoTime(ret.received_at),
      ReturnItems: returnItems(ret),
    }),
    uniqueId: `return-received-${ret.id}`,
  }
}

export function buildRefundedOrder(order: OrderInput, refund: RefundInput): EmailEventPayload {
  const amount = toMoney(refund.amount)
  return {
    metricName: "Refunded Order",
    profile: profileOf(order),
    properties: compact({
      ...orderCommon(order),
      RefundId: refund.id,
      RefundAmount: amount,
      RefundedAt: isoTime(refund.created_at),
    }),
    value: amount,
    uniqueId: `refunded-${refund.id}`,
  }
}

/** One Refunded Order event per refund on the payment. Each keeps its own refund id, so a repeated event dedupes in the email worker. */
export function buildRefundedOrders(order: OrderInput, refunds: RefundInput[]): EmailEventPayload[] {
  return refunds.map((refund) => buildRefundedOrder(order, refund))
}

export type SameEmailOrder = {
  id: string
  created_at?: Date | string | null
  is_draft_order?: boolean | null
}

/**
 * True when no earlier non-draft order shares this order's email. Only orders
 * created before this one count, so a late event for an older order never
 * reads as a repeat because of a newer one. An order without a timestamp is
 * treated as not first, so the answer errs toward a repeat customer.
 */
export function isFirstOrder(
  order: { id: string; created_at?: Date | string | null },
  sameEmailOrders: SameEmailOrder[]
): boolean {
  const created = toDate(order.created_at)
  return !sameEmailOrders.some((other) => {
    if (other.id === order.id || other.is_draft_order === true) {
      return false
    }
    const otherCreated = toDate(other.created_at)
    if (!created || !otherCreated) {
      return true
    }
    return otherCreated.getTime() < created.getTime()
  })
}

export function buildExchangeCreated(order: OrderInput, exchange: ExchangeInput): EmailEventPayload {
  const items = (exchange.additional_items ?? [])
    .filter((entry): entry is { quantity: number | string; item?: LineItem | null } => entry != null)
    .map((entry) =>
      compact({
        ItemName: entry.item?.product_title || entry.item?.title || undefined,
        SKU: entry.item?.variant_sku ?? undefined,
        Quantity: toQuantity(entry.quantity),
      })
    )
  return {
    metricName: "Exchange Created",
    profile: profileOf(order),
    properties: { ...orderCommon(order), ExchangeId: exchange.id, ExchangeItems: items },
    uniqueId: `exchange-${exchange.id}`,
  }
}

export function buildClaimCreated(order: OrderInput, claim: ClaimInput): EmailEventPayload {
  const items = (claim.claim_items ?? [])
    .filter((entry): entry is NonNullable<typeof entry> => entry != null)
    .map((entry) =>
      compact({
        ItemName: entry.item?.product_title || entry.item?.title || undefined,
        SKU: entry.item?.variant_sku ?? undefined,
        Quantity: toQuantity(entry.quantity),
        Reason: entry.reason ?? undefined,
      })
    )
  return {
    metricName: "Claim Created",
    profile: profileOf(order),
    properties: compact({
      ...orderCommon(order),
      ClaimId: claim.id,
      ClaimType: claim.type ?? undefined,
      ClaimItems: items,
    }),
    uniqueId: `claim-${claim.id}`,
  }
}

/**
 * Password reset email payload. The email stays out of the URL; the storefront
 * prefills it from the token. The uniqueId hashes the token so the secret never
 * appears in the email worker's event log.
 */
export function buildPasswordReset(input: {
  email: string
  token: string
  countryCode?: string | null
  audience?: "retail" | "wholesale"
}): EmailEventPayload {
  const countryCode = normalizeCountry(input.countryCode)
  const resetPath = `/reset-password?token=${encodeURIComponent(input.token)}`
  const resetUrl =
    input.audience === "wholesale"
      ? wholesalePageUrl(resetPath, countryCode, "ResetURL")
      : pageUrl(resetPath, countryCode, "ResetURL")
  const tokenHash = createHash("sha256").update(input.token).digest("hex").slice(0, 16)

  return {
    metricName: "Requested Password Reset",
    profile: { email: input.email },
    properties: compact({
      ResetURL: resetUrl,
      CountryCode: countryCode,
      ExpiresInMinutes: RESET_TOKEN_TTL_MINUTES,
    }),
    uniqueId: `password-reset-${tokenHash}`,
  }
}

const REDACTED = "[redacted]"
// Free text from customers (review body, private feedback, help note) stays out of logs.
const SENSITIVE_KEYS = new Set(["ResetURL", "HelpURL", "ReviewURL", "Body", "PrivateFeedback", "Note",
  // Standing order notices: the buyer, their business and their card.
  "BuyerEmail", "CompanyName", "CardLast4"])
const SENSITIVE_VALUE = /(token=|\/order\/help\/|\/review\/|\/reset-password)/

function redactValue(value: unknown, key: string | undefined): unknown {
  if (typeof value === "string") {
    return (key !== undefined && SENSITIVE_KEYS.has(key)) || SENSITIVE_VALUE.test(value)
      ? REDACTED
      : value
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactValue(entry, key))
  }
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([entryKey, entry]) => [entryKey, redactValue(entry, entryKey)])
    )
  }
  return value
}

/**
 * A copy of the payload that is safe to write to logs: the profile email is
 * replaced by its hash and signed links or tokens are redacted.
 */
export function redactPayloadForLog(payload: EmailEventPayload): Record<string, unknown> {
  return {
    metricName: payload.metricName,
    uniqueId: payload.uniqueId,
    value: payload.value,
    profile: { email: emailHash(payload.profile.email) },
    properties: redactValue(payload.properties, undefined),
  }
}

/** Fields to query for the order-scoped lifecycle events. */
export const orderQueryFields = [
  "id",
  "display_id",
  "order_code.code",
  "created_at",
  "email",
  "currency_code",
  "total",
  "subtotal",
  "item_subtotal",
  "shipping_total",
  "tax_total",
  "discount_total",
  "canceled_at",
  "sales_channel.id",
  "sales_channel.metadata",
  "items.*",
  "items.product.metadata",
  "shipping_address.*",
  "billing_address.*",
  "fulfillments.*",
  "fulfillments.labels.*",
  "fulfillments.items.*",
  "returns.*",
  "returns.items.*",
  "returns.items.reason.*",
  "returns.items.item.*",
]
