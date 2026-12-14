import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { readFrequency } from "./plan"
import {
  resolveProductSubscriptionConfig,
  resolveRecurringVariant,
  sortPaymentMethodSummaries,
  toPaymentMethodSummary,
  type ProductSubscriptionConfig,
  type RecurringVariant,
} from "./reorder"

type Address = Record<string, unknown> | null | undefined
type PaymentSession = { id?: string; provider_id?: string; data?: Record<string, unknown> | null }

export type MixedCheckoutCart = {
  id: string
  customer_id?: string | null
  email?: string | null
  region_id?: string | null
  currency_code?: string | null
  sales_channel_id?: string | null
  shipping_address?: Address
  billing_address?: Address
  customer?: {
    id?: string
    email?: string | null
    first_name?: string | null
    last_name?: string | null
    account_holders?: Array<{ id: string; provider_id: string; external_id?: string | null; data?: Record<string, unknown> | null }> | null
  } | null
  payment_collection?: { id?: string; payment_sessions?: PaymentSession[] | null } | null
}

export type CompletedOrder = {
  id: string
  display_id?: number | null
  created_at: string | Date
  customer_id?: string | null
  email?: string | null
  region_id?: string | null
  currency_code?: string | null
  sales_channel_id?: string | null
  shipping_address?: Address
  billing_address?: Address
}

export type OrderSubscriptionLine = {
  id: string
  quantity?: number | string | null
  detail?: { quantity?: number | string | null } | null
  metadata?: Record<string, unknown> | null
  variant_id?: string | null
  variant?: {
    id?: string | null
    sku?: string | null
    title?: string | null
    product?: { id?: string | null; title?: string | null } | null
  } | null
}

export type MixedSubscriptionRecordInput = {
  order_id: string
  order_display_id: number | null
  source_line_item_id: string
  customer_id: string
  cart_id: string
  frequency_interval: "week" | "month" | "year"
  frequency_value: number
  started_at: string
  next_renewal_at: string
  is_trial: boolean
  trial_ends_at: string | null
  trial_days: number
  customer_snapshot: { email: string; full_name: string | null }
  product_snapshot: Record<string, unknown>
  pricing_snapshot: Record<string, unknown> | null
  shipping_address: Record<string, unknown>
  payment_context: Record<string, unknown>
}

function invalid(message: string): never {
  throw new MedusaError(MedusaError.Types.INVALID_DATA, message)
}

const DAY = 86_400_000

export async function buildMixedSubscriptionRecordInput(
  container: MedusaContainer,
  input: { cart: MixedCheckoutCart; order: CompletedOrder; item: OrderSubscriptionLine; templateCartId: string }
): Promise<MixedSubscriptionRecordInput> {
  const { cart, order, item, templateCartId } = input
  const productId = item.variant?.product?.id
  const variantId = item.variant_id ?? item.variant?.id
  if (!productId || !variantId) invalid("Subscription line item must resolve to a product variant")
  if (!cart.customer_id) invalid("Subscription checkout requires a cart linked to a customer")

  const frequency = readFrequency(item.metadata)
  const config = await resolveProductSubscriptionConfig(container, { product_id: productId, variant_id: variantId, allow_starter: true })
  if (!config.is_enabled) invalid("Subscription product is unavailable")
  if (!config.allowed_frequencies.some((entry) => entry.interval === frequency.interval && entry.value === frequency.value)) {
    invalid("Subscription cadence is unavailable")
  }

  const recurring = await resolveRecurringVariant(container, { product_id: productId, variant_id: variantId })
  const trialDays = readTrialDays(config)
  const schedule = buildSubscriptionSchedule(order.created_at, frequency, trialDays)

  return {
    order_id: order.id,
    order_display_id: order.display_id ?? null,
    source_line_item_id: item.id,
    customer_id: cart.customer_id,
    cart_id: templateCartId,
    frequency_interval: frequency.interval,
    frequency_value: frequency.value,
    started_at: schedule.startedAt,
    next_renewal_at: schedule.nextRenewalAt,
    is_trial: trialDays > 0,
    trial_ends_at: schedule.trialEndsAt,
    trial_days: trialDays,
    customer_snapshot: {
      email: readCustomerEmail(cart),
      full_name: [cart.customer?.first_name, cart.customer?.last_name].filter(Boolean).join(" ").trim() || null,
    },
    product_snapshot: buildProductSnapshot(item, productId, recurring),
    pricing_snapshot: buildPricingSnapshot(config, frequency),
    shipping_address: buildShippingAddress(cart.shipping_address),
    payment_context: await buildPaymentContext(container, cart),
  }
}

export function buildSubscriptionSchedule(
  orderCreatedAt: string | Date,
  frequency: { interval: "week" | "month" | "year"; value: number },
  trialDays: number
) {
  const startedAt = orderCreatedAt instanceof Date ? new Date(orderCreatedAt) : new Date(orderCreatedAt)
  if (!Number.isFinite(startedAt.getTime())) invalid("Completed order has no usable creation date")
  const trialEndsAt = trialDays > 0 ? addDays(startedAt, trialDays) : null
  const nextRenewalAt = trialEndsAt ?? advanceCadence(startedAt, frequency)
  return {
    startedAt: startedAt.toISOString(),
    trialEndsAt: trialEndsAt ? trialEndsAt.toISOString() : null,
    nextRenewalAt: nextRenewalAt.toISOString(),
  }
}

export function buildPricingSnapshot(config: ProductSubscriptionConfig, frequency: { interval: string; value: number }) {
  const discount = config.discount_per_frequency.find((entry) => entry.interval === frequency.interval && entry.value === frequency.value)
  if (!discount) return null
  return {
    discount_type: discount.discount_type,
    discount_value: discount.discount_value,
    label: discount.discount_type === "percentage" ? `${discount.discount_value}% off` : `${discount.discount_value} off`,
  }
}

function buildProductSnapshot(item: OrderSubscriptionLine, productId: string, recurring: RecurringVariant) {
  return {
    product_id: productId,
    product_title: item.variant?.product?.title ?? "Unknown product",
    variant_id: recurring.variant.id,
    variant_title: recurring.variant.title ?? "Unknown variant",
    sku: recurring.variant.sku ?? null,
    // Renewals recompute shipping from the refill and address instead of
    // inheriting the first order's shipping method.
    retail_renewal_shipping: 1,
    ...(recurring.starter
      ? { starter: { variant_id: item.variant?.id, variant_title: recurring.starter.title, sku: recurring.starter.sku } }
      : {}),
  }
}

function readTrialDays(config: ProductSubscriptionConfig) {
  const days = config.rules?.trial_enabled ? Number(config.rules.trial_days ?? 0) : 0
  return Number.isFinite(days) && days > 0 ? days : 0
}

function readCustomerEmail(cart: MixedCheckoutCart) {
  const email = cart.customer?.email ?? cart.email
  if (!email) invalid("Subscription checkout requires a customer email")
  return email
}

function buildShippingAddress(address: Address) {
  if (!address) invalid("Subscription checkout requires a shipping address")
  return {
    first_name: readString(address.first_name),
    last_name: readString(address.last_name),
    company: readNullableString(address.company),
    address_1: readString(address.address_1),
    address_2: readNullableString(address.address_2),
    city: readString(address.city),
    postal_code: readString(address.postal_code),
    province: readNullableString(address.province),
    country_code: readString(address.country_code).toUpperCase(),
    phone: readNullableString(address.phone),
  }
}

async function buildPaymentContext(container: MedusaContainer, cart: MixedCheckoutCart) {
  const collectionId = cart.payment_collection?.id ?? null
  const sessions = cart.payment_collection?.payment_sessions ?? []
  const session =
    sessions.find((entry) => typeof entry.data?.payment_method === "string" && !!entry.data.payment_method) ??
    sessions[0] ??
    null
  if (!collectionId || !session?.id || !session.provider_id) invalid("Subscription checkout requires an initialized payment session")

  const reference =
    readNullableString(session.data?.payment_method) ??
    (await resolveSavedPaymentMethodReference(container, cart.customer, session.provider_id))
  if (!reference) invalid("Subscription checkout requires a reusable payment method reference")

  return {
    payment_provider_id: session.provider_id,
    source_payment_collection_id: collectionId,
    source_payment_session_id: session.id,
    payment_method_reference: reference,
    customer_payment_reference: readNullableString(session.data?.customer) ?? readNullableString(session.data?.customer_id) ?? null,
  }
}

async function resolveSavedPaymentMethodReference(
  container: MedusaContainer,
  customer: MixedCheckoutCart["customer"],
  providerId: string
): Promise<string | null> {
  if (!customer?.id) invalid("Subscription checkout requires a customer record to resolve a reusable payment method")
  const accountHolder = (customer.account_holders ?? []).find((entry) => entry.provider_id === providerId) ?? null
  if (!accountHolder?.id) invalid(`Subscription checkout requires a saved payment account holder for provider '${providerId}'`)

  const paymentModule = container.resolve(Modules.PAYMENT)
  const methods = (await paymentModule.listPaymentMethods({
    provider_id: providerId,
    context: { account_holder: { ...accountHolder, data: accountHolder.data ?? {} } },
  } as never)) as Array<{ id?: string; data?: { created?: number } | null }>
  const latest = sortPaymentMethodSummaries(
    (methods ?? []).filter((method) => !!method?.id).map((method) => toPaymentMethodSummary(method, providerId))
  )[0]
  if (!latest?.id) invalid(`Subscription checkout requires at least one saved payment method for provider '${providerId}'`)
  return latest.id
}

function advanceCadence(date: Date, frequency: { interval: "week" | "month" | "year"; value: number }) {
  const next = new Date(date)
  switch (frequency.interval) {
    case "week":
      next.setUTCDate(next.getUTCDate() + frequency.value * 7)
      break
    case "month":
      next.setUTCMonth(next.getUTCMonth() + frequency.value)
      break
    case "year":
      next.setUTCFullYear(next.getUTCFullYear() + frequency.value)
      break
  }
  return next
}

function addDays(date: Date, days: number) {
  const next = new Date(date.getTime() + days * DAY)
  return next
}

function readString(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) invalid("Subscription checkout requires complete address data")
  return value.trim()
}

function readNullableString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null
}
