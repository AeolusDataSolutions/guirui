/**
 * Types for the "Subscribe & save" feature (Reorder plugin on the backend).
 * Type-only module: it has no runtime code so it can be shared by server
 * actions, client components and the node test runner.
 */

export type SubscriptionInterval = "week" | "month" | "year"

export type SubscriptionCadence = {
  frequency_interval: SubscriptionInterval
  frequency_value: number
}

export type SubscriptionDiscount = {
  type: "percentage" | "fixed"
  value: number
}

export type SubscriptionFrequency = SubscriptionCadence & {
  label: string
  discount: SubscriptionDiscount | null
}

/** An offer that is available. Unavailable offers are never represented. */
export type SubscriptionOffer = {
  product_id: string
  variant_id: string | null
  allowed_frequencies: SubscriptionFrequency[]
  minimum_cycles: number | null
  trial_days: number | null
  recurring_variant_id?: string | null
  recurring_sku?: string | null
  recurring_unit_amount?: number | null
  recurring_currency_code?: string | null
  renewal_shipping_required?: boolean
}

export type SubscriptionRenewalShippingQuote = {
  shipping_option_id: string
  amount: number
  currency_code: string
}

export type PurchaseMode = "one_time" | "subscription"

/** Why a cart cannot take the item being added. */
export type CartConflictReason = "cart_has_items" | "cart_has_subscription"

/** Why a cart cannot be checked out as a subscription. */
export type SubscriptionCartIssue =
  | "mixed_cart"
  | "multiple_subscriptions"
  | "quantity"
  | "invalid_cadence"

export type CartConflictCopy = {
  message: string
  replaceLabel: string
  keepLabel: string
}

export type SubscriptionPaymentStatus = "ok" | "recovery_required" | string

export type ActiveCancellationCase = {
  id: string
  status: string
}

export type PaymentRecovery = {
  state: string
  retry_eligible: boolean
  attempt_count: number | null
  max_attempts: number | null
  next_retry_at: string | null
  last_error_message: string | null
}

export type SubscriptionPaymentMethod = {
  id: string
  provider_id: string
  type: string
  brand: string | null
  last4: string | null
  exp_month: number | null
  exp_year: number | null
  is_current: boolean
}

export type SubscriptionAddress = {
  first_name: string
  last_name: string
  company: string | null
  address_1: string
  address_2: string | null
  city: string
  postal_code: string
  province: string | null
  country_code: string
  phone: string | null
}

export type SubscriptionSummary = {
  id: string
  reference: string
  status: string
  created_at: string | null
  product_title: string | null
  variant_title: string | null
  next_renewal_at: string | null
  effective_next_renewal_at: string | null
  active_cancellation_case: ActiveCancellationCase | null
}

export type ScheduledPlanChange = {
  variant_title: string | null
  frequency_interval: string | null
  frequency_value: number | null
  effective_at: string | null
}

export type SubscriptionDetail = SubscriptionSummary & {
  product_id: string | null
  variant_id: string | null
  frequency_interval: SubscriptionInterval
  frequency_value: number
  skip_next_cycle: boolean
  last_renewal_at: string | null
  shipping_address: SubscriptionAddress | null
  payment_status: SubscriptionPaymentStatus
  payment_provider_id: string | null
  payment_method: SubscriptionPaymentMethod | null
  payment_recovery: PaymentRecovery | null
  /** True while paused because a renewal payment failed and the refill was canceled. */
  paused_for_payment: boolean
  scheduled_plan_change: ScheduledPlanChange | null
}

export type SubscriptionPaymentMethodList = {
  payment_provider_id: string | null
  payment_methods: SubscriptionPaymentMethod[]
}

export type SubscribeResult = {
  order_id: string
  subscription_id: string
  next_renewal_at: string | null
}

/** POST /store/carts/:id/complete-with-subscriptions */
export type MixedSubscribeResult = {
  order_id: string
  subscription_ids: string[]
}

export type SubscriptionOrderLike = {
  id: string
  display_id: number | null
  /** The public order code (GR-XXXXXX) shown to the customer; null if the order has none. */
  order_code?: string | null
  created_at: string
  total: number | null
  currency_code: string
  metadata?: Record<string, unknown> | null
}

export type SubscriptionOrderKind = "first" | "renewal"

/** State returned by the account form actions (used with useActionState). */
export type SubscriptionActionState = {
  status: "idle" | "success" | "error"
  message: string | null
  error: string | null
}

/** Result of a cart level action that can fail without throwing. */
export type SubscriptionCartResult = { ok: true } | { ok: false; error: string }
