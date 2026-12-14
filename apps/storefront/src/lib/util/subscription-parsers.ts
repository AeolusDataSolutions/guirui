/**
 * Runtime guards for the Reorder plugin's store API. Payloads cross a network
 * boundary, so nothing is trusted: each parser returns null (or drops the
 * item) when the shape is not what the storefront relies on.
 *
 * Self contained on purpose (type imports only) so the node test runner can
 * load it directly.
 */
import type {
  ActiveCancellationCase,
  MixedSubscribeResult,
  PaymentRecovery,
  ScheduledPlanChange,
  SubscribeResult,
  SubscriptionAddress,
  SubscriptionDetail,
  SubscriptionDiscount,
  SubscriptionFrequency,
  SubscriptionInterval,
  SubscriptionOffer,
  SubscriptionOrderLike,
  SubscriptionPaymentMethod,
  SubscriptionPaymentMethodList,
  SubscriptionRenewalShippingQuote,
  SubscriptionSummary,
} from "./subscription-types"

type UnknownRecord = Record<string, unknown>

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

function interval(value: unknown): SubscriptionInterval | null {
  return value === "week" || value === "month" || value === "year"
    ? value
    : null
}

function parseDiscount(raw: unknown): SubscriptionDiscount | null {
  if (!isRecord(raw)) {
    return null
  }
  const value = num(raw.value)
  if ((raw.type !== "percentage" && raw.type !== "fixed") || value === null) {
    return null
  }
  return { type: raw.type, value }
}

function parseFrequency(raw: unknown): SubscriptionFrequency | null {
  if (!isRecord(raw)) {
    return null
  }
  const frequencyInterval = interval(raw.frequency_interval)
  const frequencyValue = num(raw.frequency_value)
  if (
    !frequencyInterval ||
    frequencyValue === null ||
    !Number.isInteger(frequencyValue) ||
    frequencyValue < 1
  ) {
    return null
  }
  return {
    frequency_interval: frequencyInterval,
    frequency_value: frequencyValue,
    label: str(raw.label) ?? "",
    discount: parseDiscount(raw.discount),
  }
}

/**
 * GET /store/products/:id/subscription-offer. Returns null unless the offer is
 * available and has at least one valid cadence, so callers treat "no offer",
 * "disabled" and "malformed" the same way.
 */
export function parseSubscriptionOffer(raw: unknown): SubscriptionOffer | null {
  const offer = isRecord(raw) ? raw.subscription_offer : null
  if (!isRecord(offer) || offer.is_subscription_available !== true) {
    return null
  }

  const productId = str(offer.product_id)
  const frequencies = Array.isArray(offer.allowed_frequencies)
    ? offer.allowed_frequencies
        .map(parseFrequency)
        .filter((f): f is SubscriptionFrequency => f !== null)
    : []

  if (!productId || frequencies.length === 0) {
    return null
  }

  const trial = isRecord(offer.trial) ? offer.trial : null
  const trialDays = trial && trial.is_enabled === true ? num(trial.days) : null

  const parsed: SubscriptionOffer = {
    product_id: productId,
    variant_id: str(offer.variant_id),
    allowed_frequencies: frequencies,
    minimum_cycles: num(offer.minimum_cycles),
    trial_days: trialDays && trialDays > 0 ? trialDays : null,
  }

  if (isRecord(raw) && "recurring_variant_id" in raw) {
    const recurringVariantId = str(raw.recurring_variant_id)
    const recurringSku = str(raw.recurring_sku)
    const recurringUnitAmount = num(raw.recurring_unit_amount)
    const recurringCurrencyCode = str(raw.currency_code)
    if (recurringVariantId !== null) parsed.recurring_variant_id = recurringVariantId
    if (recurringSku !== null) parsed.recurring_sku = recurringSku
    if (recurringUnitAmount !== null) parsed.recurring_unit_amount = recurringUnitAmount
    if (recurringCurrencyCode !== null) parsed.recurring_currency_code = recurringCurrencyCode
    if (typeof raw.renewal_shipping_required === "boolean") {
      parsed.renewal_shipping_required = raw.renewal_shipping_required
    }
  }

  return parsed
}

/** GET /store/carts/:id/retail-subscription-shipping-quote */
export function parseRenewalShippingQuote(
  raw: unknown
): SubscriptionRenewalShippingQuote | null {
  if (!isRecord(raw)) {
    return null
  }
  const shippingOptionId = str(raw.shipping_option_id)
  const amount = num(raw.amount)
  const currencyCode = str(raw.currency_code)
  if (!shippingOptionId || amount === null || amount < 0 || !currencyCode) {
    return null
  }
  return {
    shipping_option_id: shippingOptionId,
    amount,
    currency_code: currencyCode,
  }
}

function parseCancellationCase(raw: unknown): ActiveCancellationCase | null {
  if (!isRecord(raw)) {
    return null
  }
  const id = str(raw.id)
  const status = str(raw.status)
  return id && status ? { id, status } : null
}

function parseSummaryFields(raw: UnknownRecord): SubscriptionSummary | null {
  const id = str(raw.id)
  const status = str(raw.status)
  if (!id || !status) {
    return null
  }
  return {
    id,
    reference: str(raw.reference) ?? id,
    status,
    created_at: str(raw.created_at),
    product_title: str(raw.product_title),
    variant_title: str(raw.variant_title),
    next_renewal_at: str(raw.next_renewal_at),
    effective_next_renewal_at: str(raw.effective_next_renewal_at),
    active_cancellation_case: parseCancellationCase(
      raw.active_cancellation_case
    ),
  }
}

/** GET /store/customers/me/subscriptions */
export function parseSubscriptionList(raw: unknown): SubscriptionSummary[] {
  const list = isRecord(raw) ? raw.subscriptions : null
  if (!Array.isArray(list)) {
    return []
  }
  return list
    .map((item) => (isRecord(item) ? parseSummaryFields(item) : null))
    .filter((item): item is SubscriptionSummary => item !== null)
}

function parseAddress(raw: unknown): SubscriptionAddress | null {
  if (!isRecord(raw)) {
    return null
  }
  const address1 = str(raw.address_1)
  const city = str(raw.city)
  const country = str(raw.country_code)
  if (!address1 || !city || !country) {
    return null
  }
  return {
    first_name: str(raw.first_name) ?? "",
    last_name: str(raw.last_name) ?? "",
    company: str(raw.company),
    address_1: address1,
    address_2: str(raw.address_2),
    city,
    postal_code: str(raw.postal_code) ?? "",
    province: str(raw.province),
    country_code: country,
    phone: str(raw.phone),
  }
}

function parsePaymentMethod(raw: unknown): SubscriptionPaymentMethod | null {
  if (!isRecord(raw)) {
    return null
  }
  const id = str(raw.id)
  if (!id) {
    return null
  }
  return {
    id,
    provider_id: str(raw.provider_id) ?? "",
    type: str(raw.type) ?? "card",
    brand: str(raw.brand),
    last4: str(raw.last4),
    exp_month: num(raw.exp_month),
    exp_year: num(raw.exp_year),
    is_current: raw.is_current === true,
  }
}

function parseRecovery(raw: unknown): PaymentRecovery | null {
  if (!isRecord(raw)) {
    return null
  }
  const state = str(raw.state)
  if (!state) {
    return null
  }
  return {
    state,
    retry_eligible: raw.retry_eligible === true,
    attempt_count: num(raw.attempt_count),
    max_attempts: num(raw.max_attempts),
    next_retry_at: str(raw.next_retry_at),
    last_error_message: str(raw.last_error_message),
  }
}

function parsePlanChange(raw: unknown): ScheduledPlanChange | null {
  if (!isRecord(raw)) {
    return null
  }
  return {
    variant_title: str(raw.variant_title),
    frequency_interval: str(raw.frequency_interval),
    frequency_value: num(raw.frequency_value),
    effective_at: str(raw.effective_at),
  }
}

/** GET /store/customers/me/subscriptions/:id (and the action responses). */
export function parseSubscriptionDetail(
  raw: unknown
): SubscriptionDetail | null {
  const record = isRecord(raw) ? raw.subscription : null
  if (!isRecord(record)) {
    return null
  }

  const summary = parseSummaryFields(record)
  const frequencyInterval = interval(record.frequency_interval)
  const frequencyValue = num(record.frequency_value)
  if (!summary || !frequencyInterval || frequencyValue === null) {
    return null
  }

  return {
    ...summary,
    product_id: str(record.product_id),
    variant_id: str(record.variant_id),
    frequency_interval: frequencyInterval,
    frequency_value: frequencyValue,
    skip_next_cycle: record.skip_next_cycle === true,
    last_renewal_at: str(record.last_renewal_at),
    shipping_address: parseAddress(record.shipping_address),
    payment_status: str(record.payment_status) ?? "ok",
    payment_provider_id: str(record.payment_provider_id),
    payment_method: parsePaymentMethod(record.payment_method),
    payment_recovery: parseRecovery(record.payment_recovery),
    paused_for_payment: record.paused_for_payment === true,
    scheduled_plan_change: parsePlanChange(record.scheduled_plan_change),
  }
}

/** GET /store/customers/me/subscriptions/:id/payment-methods */
export function parsePaymentMethodList(
  raw: unknown
): SubscriptionPaymentMethodList {
  if (!isRecord(raw)) {
    return { payment_provider_id: null, payment_methods: [] }
  }
  const methods = Array.isArray(raw.payment_methods)
    ? raw.payment_methods
        .map(parsePaymentMethod)
        .filter((m): m is SubscriptionPaymentMethod => m !== null)
    : []
  return {
    payment_provider_id: str(raw.payment_provider_id),
    payment_methods: methods,
  }
}

/** POST /store/carts/:id/subscribe */
export function parseSubscribeResult(raw: unknown): SubscribeResult | null {
  if (!isRecord(raw) || raw.type !== "order") {
    return null
  }
  const order = isRecord(raw.order) ? raw.order : null
  const subscription = isRecord(raw.subscription) ? raw.subscription : null
  const orderId = order ? str(order.id) : null
  const subscriptionId = subscription ? str(subscription.id) : null
  if (!orderId || !subscriptionId) {
    return null
  }
  return {
    order_id: orderId,
    subscription_id: subscriptionId,
    next_renewal_at: subscription ? str(subscription.next_renewal_at) : null,
  }
}

/** POST /store/carts/:id/complete-with-subscriptions */
export function parseMixedSubscribeResult(
  raw: unknown
): MixedSubscribeResult | null {
  if (!isRecord(raw) || raw.type !== "order") {
    return null
  }
  const order = isRecord(raw.order) ? raw.order : null
  const orderId = order ? str(order.id) : null
  if (!orderId) {
    return null
  }
  const subscriptions = Array.isArray(raw.subscriptions)
    ? raw.subscriptions
        .map((item) => (isRecord(item) ? str(item.id) : null))
        .filter((id): id is string => id !== null)
    : []
  return { order_id: orderId, subscription_ids: subscriptions }
}

/** Rows of GET /store/orders, reduced to what the subscription pages use. */
export function parseOrderList(raw: unknown): SubscriptionOrderLike[] {
  const list = isRecord(raw) ? raw.orders : null
  if (!Array.isArray(list)) {
    return []
  }
  return list.flatMap((item): SubscriptionOrderLike[] => {
    if (!isRecord(item)) {
      return []
    }
    const id = str(item.id)
    const createdAt = str(item.created_at)
    const currency = str(item.currency_code)
    if (!id || !createdAt || !currency) {
      return []
    }
    return [
      {
        id,
        display_id: num(item.display_id),
        order_code:
          isRecord(item.order_code) ? str(item.order_code.code) : null,
        created_at: createdAt,
        total: num(item.total),
        currency_code: currency,
        metadata: isRecord(item.metadata) ? item.metadata : null,
      },
    ]
  })
}
