/**
 * Pure helpers for "Subscribe & save": cadence labels, discount math, cart
 * rules and renewal dates. No framework imports, so the node test runner can
 * load this file directly (see __tests__/subscriptions.test.ts).
 *
 * The backend is authoritative for every number here. The client mirrors its
 * rules so the page can show prices and block invalid carts early.
 */
import type {
  CartConflictCopy,
  CartConflictReason,
  PurchaseMode,
  SubscriptionCadence,
  SubscriptionCartIssue,
  SubscriptionDetail,
  SubscriptionDiscount,
  SubscriptionFrequency,
  SubscriptionInterval,
  SubscriptionOffer,
  SubscriptionOrderKind,
  SubscriptionOrderLike,
  SubscriptionSummary,
} from "./subscription-types"

type LineLike = {
  id?: string
  product_id?: string | null
  variant_id?: string | null
  quantity?: number | null
  metadata?: Record<string, unknown> | null
}

type CartLike = {
  items?: readonly LineLike[] | null
}

const INTERVALS: readonly SubscriptionInterval[] = ["week", "month", "year"]

export function isSubscriptionsEnabled(): boolean {
  return process.env.NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED === "true"
}

/**
 * One checkout for a cart holding one-time items and one or more subscription
 * lines. The backend switch (MIXED_SUBSCRIPTION_CHECKOUT_ENABLED) must be on
 * too; with this off the storefront keeps splitting the cart.
 */
export function isMixedSubscriptionCheckoutEnabled(): boolean {
  return process.env.NEXT_PUBLIC_MIXED_SUBSCRIPTION_CHECKOUT_ENABLED === "true"
}

export function isSubscriptionInterval(
  value: unknown
): value is SubscriptionInterval {
  return INTERVALS.some((interval) => interval === value)
}

/** "Every week", "Every 8 weeks". Matches the labels the backend returns. */
export function formatCadence(cadence: SubscriptionCadence): string {
  const unit = cadence.frequency_interval
  return cadence.frequency_value === 1
    ? `Every ${unit}`
    : `Every ${cadence.frequency_value} ${unit}s`
}

export function cadenceKey(cadence: SubscriptionCadence): string {
  return `${cadence.frequency_interval}:${cadence.frequency_value}`
}

function roundCurrency(amount: number): number {
  return Math.round(amount * 100) / 100
}

/** Amount taken off a line total. Mirrors the backend's pricing sync. */
export function subscriptionDiscountAmount(
  gross: number,
  discount: SubscriptionDiscount | null
): number {
  if (!discount || !(gross > 0) || !(discount.value > 0)) {
    return 0
  }

  const amount =
    discount.type === "percentage"
      ? roundCurrency((gross * discount.value) / 100)
      : roundCurrency(discount.value)

  return Math.min(amount, gross)
}

export function subscriptionPrice(
  gross: number,
  discount: SubscriptionDiscount | null
): number {
  return roundCurrency(gross - subscriptionDiscountAmount(gross, discount))
}

/** "10%" or a formatted amount for a fixed discount. */
export function formatDiscount(
  discount: SubscriptionDiscount,
  formatMoney: (amount: number) => string
): string {
  return discount.type === "percentage"
    ? `${discount.value}%`
    : formatMoney(discount.value)
}

// Cart rules ----------------------------------------------------------------

export function isSubscriptionItem(item: LineLike): boolean {
  const flag = item.metadata?.is_subscription
  return flag === true || flag === "true"
}

export function getItemCadence(item: LineLike): SubscriptionCadence | null {
  const interval = item.metadata?.frequency_interval
  const raw = item.metadata?.frequency_value
  const value = typeof raw === "string" ? Number(raw) : raw

  if (
    !isSubscriptionInterval(interval) ||
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1
  ) {
    return null
  }

  return { frequency_interval: interval, frequency_value: value }
}

export function getSubscriptionItems<T extends LineLike>(
  items: readonly T[] | null | undefined
): T[] {
  return (items ?? []).filter(isSubscriptionItem)
}

export function isSubscriptionCart(cart: CartLike | null | undefined): boolean {
  return getSubscriptionItems(cart?.items).length > 0
}

/**
 * How a cart's lines group for checkout: subscription lines each complete
 * in their own cart, one-time lines stay together. A split is needed when
 * the cart holds at least one subscription alongside one-time items, or
 * more than one subscription.
 */
export function planSubscriptionSplit<T extends LineLike>(
  items: readonly T[] | null | undefined
): { subscriptionItems: T[]; oneTimeItems: T[]; needsSplit: boolean } {
  const all = items ?? []
  const subscriptionItems = getSubscriptionItems(all)
  const oneTimeItems = all.filter((item) => !isSubscriptionItem(item))
  const needsSplit =
    subscriptionItems.length >= 1 &&
    (oneTimeItems.length > 0 || subscriptionItems.length > 1)

  return { subscriptionItems, oneTimeItems, needsSplit }
}

/** True when this cart uses the single mixed-checkout path (flag on only). */
export function isMixedSubscriptionCheckoutCart(
  cart: CartLike | null | undefined
): boolean {
  return (
    isMixedSubscriptionCheckoutEnabled() &&
    planSubscriptionSplit(cart?.items).needsSplit
  )
}

/** Null when the cart can be checked out as a subscription. */
export function validateSubscriptionCart(
  cart: CartLike | null | undefined
): SubscriptionCartIssue | null {
  const items = cart?.items ?? []
  const subscriptions = getSubscriptionItems(items)

  if (subscriptions.length === 0) {
    return null
  }
  // The split remains the default. Only the flagged single checkout accepts
  // one-time lines or more than one subscription line in the same cart.
  const mixedCheckout = isMixedSubscriptionCheckoutEnabled()
  if (items.length > subscriptions.length && !mixedCheckout) {
    return "mixed_cart"
  }
  if (subscriptions.length > 1 && !mixedCheckout) {
    return "multiple_subscriptions"
  }
  for (const item of subscriptions) {
    if (item.quantity !== 1) {
      return "quantity"
    }
    if (!getItemCadence(item)) {
      return "invalid_cadence"
    }
  }
  return null
}

/**
 * The subscription line of a valid subscription cart together with the offer
 * frequency it was bought under. Null when the cart is not a valid
 * subscription cart or the offer no longer includes that cadence.
 */
export function resolveSubscriptionLine<T extends LineLike>(
  cart: { items?: readonly T[] | null } | null | undefined,
  offer: SubscriptionOffer | null
): {
  item: T
  cadence: SubscriptionCadence
  frequency: SubscriptionFrequency
} | null {
  if (!offer || validateSubscriptionCart(cart) !== null) {
    return null
  }

  const item = getSubscriptionItems(cart?.items)[0]
  if (!item?.product_id || !item.variant_id || item.product_id !== offer.product_id || item.variant_id !== offer.variant_id) return null
  const cadence = getItemCadence(item)
  const frequency = cadence
    ? offer.allowed_frequencies.find(
        (candidate) => cadenceKey(candidate) === cadenceKey(cadence)
      )
    : undefined

  return item && cadence && frequency ? { item, cadence, frequency } : null
}

export type ResolvedSubscriptionLine<T extends LineLike> = {
  item: T
  cadence: SubscriptionCadence
  frequency: SubscriptionFrequency
}

/**
 * Resolves every subscription line in the cart against the offers fetched for
 * it. Null when any line is missing an offer or was bought under a cadence the
 * offer no longer includes, so a mixed checkout never silently drops a line.
 */
export function resolveSubscriptionLines<T extends LineLike>(
  cart: { items?: readonly T[] | null } | null | undefined,
  offers: readonly SubscriptionOffer[]
): ResolvedSubscriptionLine<T>[] | null {
  if (offers.length === 0 || validateSubscriptionCart(cart) !== null) {
    return null
  }

  const resolved: ResolvedSubscriptionLine<T>[] = []
  for (const item of getSubscriptionItems(cart?.items)) {
    const offer = offers.find(
      (candidate) =>
        candidate.product_id === item.product_id &&
        candidate.variant_id === item.variant_id
    )
    if (!offer) {
      return null
    }
    const cadence = getItemCadence(item)
    const frequency = cadence
      ? offer.allowed_frequencies.find(
          (candidate) => cadenceKey(candidate) === cadenceKey(cadence)
        )
      : undefined
    if (!cadence || !frequency) {
      return null
    }
    resolved.push({ item, cadence, frequency })
  }

  return resolved.length > 0 ? resolved : null
}

export function describeCartIssue(issue: SubscriptionCartIssue): string {
  switch (issue) {
    case "mixed_cart":
      return "Subscriptions check out separately. Continue and we'll separate your subscription from the other items when you check out."
    case "multiple_subscriptions":
      return "You can subscribe to one product at a time. Remove one of the subscriptions to continue."
    case "quantity":
      return "A subscription is one item per delivery. Set the quantity to 1 to continue."
    case "invalid_cadence":
      return "We could not read the delivery schedule for this subscription. Remove it and add it again."
  }
}

/**
 * Adding is never blocked: carts may hold one-time items and multiple
 * subscriptions for browsing. Separation happens at checkout instead (see
 * LEON-523 split), so there is no add-time conflict to report.
 */
export function checkAddToCart(
  _items: readonly LineLike[] | null | undefined,
  _adding: PurchaseMode
): CartConflictReason | null {
  return null
}

export function describeCartConflict(
  adding: PurchaseMode,
  reason: CartConflictReason
): CartConflictCopy {
  if (adding === "one_time") {
    return {
      message:
        "Your cart has a subscription, and a subscription is checked out on its own.",
      replaceLabel: "Replace my subscription with this item",
      keepLabel: "Keep my subscription",
    }
  }

  return {
    message:
      reason === "cart_has_subscription"
        ? "Your cart already has a subscription. A subscription is checked out on its own."
        : "A subscription is checked out on its own, and your cart already has other items.",
    replaceLabel: "Replace my cart with this subscription",
    keepLabel: "Keep my cart",
  }
}

/** A subscription line is always one item per delivery. */
export function canChangeQuantity(item: LineLike): boolean {
  return !isSubscriptionItem(item)
}

type DiscountLabelCart = CartLike & {
  promotions?: readonly unknown[] | null
}

/** Label for the discount row in cart totals. */
export function getCartDiscountLabel(
  cart: DiscountLabelCart | null | undefined
): string {
  return isSubscriptionCart(cart) && !(cart?.promotions?.length ?? 0)
    ? "Subscription discount"
    : "Discount"
}

// Dates ---------------------------------------------------------------------

/** Adds a cadence in UTC, the way the backend schedules renewals. */
export function addCadence(start: Date, cadence: SubscriptionCadence): Date {
  const next = new Date(start.getTime())

  switch (cadence.frequency_interval) {
    case "week":
      next.setUTCDate(next.getUTCDate() + cadence.frequency_value * 7)
      return next
    case "month":
      next.setUTCMonth(next.getUTCMonth() + cadence.frequency_value)
      return next
    case "year":
      next.setUTCFullYear(next.getUTCFullYear() + cadence.frequency_value)
      return next
  }
}

/** First renewal: the end of the trial if there is one, else one cadence on. */
export function deriveFirstRenewalDate(
  start: Date,
  cadence: SubscriptionCadence,
  trialDays?: number | null
): Date {
  if (trialDays && trialDays > 0) {
    const end = new Date(start.getTime())
    end.setUTCDate(end.getUTCDate() + trialDays)
    return end
  }
  return addCadence(start, cadence)
}

/** "Jan 16, 2027". Always UTC so server and browser render the same text. */
export function formatRenewalDate(
  value: Date | string | null | undefined,
  locale: string = "en-US"
): string | null {
  if (!value) {
    return null
  }
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) {
    return null
  }
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date)
}

// Disclosure ----------------------------------------------------------------

export type DisclosureInput = {
  productTitle: string
  cadence: SubscriptionCadence
  /** Cart total, already formatted as money. */
  totalLabel: string
  /** "10%" or "$5.00", or null when the offer has no discount for this cadence. */
  discountLabel: string | null
  firstRenewalDate: Date
  trialDays: number | null
  minimumCycles: number | null
  starterToRefill?: {
    recurringMerchandiseLabel: string
    recurringShippingLabel: string | null
  } | null
}

/** True when the starter variant differs from the recurring refill variant. */
export function isStarterToRefillOffer(
  offer: SubscriptionOffer | null | undefined
): boolean {
  return Boolean(
    offer?.variant_id &&
      offer.recurring_variant_id &&
      offer.recurring_variant_id !== offer.variant_id &&
      typeof offer.recurring_unit_amount === "number" &&
      offer.recurring_unit_amount > 0
  )
}

/** Auto-renewal disclosure shown next to the Place order button. */
export function buildAutoRenewalDisclosure(input: DisclosureInput): string {
  const cadence = formatCadence(input.cadence).toLowerCase()
  const date = formatRenewalDate(input.firstRenewalDate) ?? "the renewal date"
  const minimum =
    input.minimumCycles && input.minimumCycles > 1
      ? `Cancel future renewals in your account. This plan has a minimum of ${input.minimumCycles} deliveries.`
      : "Cancel future renewals in your account. No minimum."

  if (input.starterToRefill) {
    const shippingPart = input.starterToRefill.recurringShippingLabel
      ? `plus ${input.starterToRefill.recurringShippingLabel} shipping and tax`
      : "plus shipping and tax"
    const discountPart = input.discountLabel
      ? ` (${input.discountLabel} off current catalog price, ${shippingPart})`
      : ` (${shippingPart})`
    return (
      `You are subscribing to ${input.productTitle}. ` +
      `Your card will be charged ${input.totalLabel} today for your first shipment (Refillable Tin + 30g Refill), ` +
      `then ${input.starterToRefill.recurringMerchandiseLabel}${discountPart} ${cadence} for a 30g refill, ` +
      `starting ${date}, until you cancel. ` +
      `Renewal pricing follows current catalog pricing; shipping and tax at renewal may differ. ${minimum}`
    )
  }

  const priceNote = input.discountLabel
    ? `price after ${input.discountLabel} off, plus shipping and tax`
    : "including shipping and tax"
  const hasTrial = !!input.trialDays && input.trialDays > 0

  const schedule = hasTrial
    ? `then ${input.totalLabel} on ${date} and ${cadence} after that, until you cancel`
    : `then ${input.totalLabel} ${cadence}, starting ${date}, until you cancel`

  return (
    `You are subscribing to ${input.productTitle}. ` +
    `Your card will be charged ${input.totalLabel} (${priceNote}) today, ${schedule}. ` +
    `Shipping and tax at renewal may differ. ${minimum}`
  )
}

/** Confirmation summary shown on the retail order confirmation page. */
export function buildSubscriptionConfirmationCopy(input: {
  cadence: SubscriptionCadence | null
  nextDate: string | null
  starterToRefill?: boolean
}): string {
  const parts: string[] = []
  if (input.starterToRefill) {
    parts.push("First shipment includes the refillable tin + 30g refill; renewals ship a 30g refill.")
  }
  if (input.cadence) {
    parts.push(`Renews ${formatCadence(input.cadence).toLowerCase()}.`)
  }
  if (input.nextDate) {
    parts.push(`Next delivery on ${input.nextDate}.`)
  }
  parts.push("Manage it in your account.")
  return parts.join(" ")
}

// Account -------------------------------------------------------------------

export type SubscriptionDisplayState =
  | "past_due"
  | "cancellation_requested"
  | "paused"
  | "cancelled"
  | "active"

export function getSubscriptionDisplayState(
  subscription: Pick<SubscriptionSummary, "status" | "active_cancellation_case">
): SubscriptionDisplayState {
  if (subscription.status === "cancelled") {
    return "cancelled"
  }
  if (subscription.status === "past_due") {
    return "past_due"
  }
  if (subscription.active_cancellation_case) {
    return "cancellation_requested"
  }
  return subscription.status === "paused" ? "paused" : "active"
}

export function subscriptionStateLabel(
  state: SubscriptionDisplayState
): string {
  switch (state) {
    case "past_due":
      return "Payment failed"
    case "cancellation_requested":
      return "Cancellation requested"
    case "paused":
      return "Paused"
    case "cancelled":
      return "Cancelled"
    case "active":
      return "Active"
  }
}

/** Which account actions apply to a subscription in this state. */
export function getAvailableActions(
  subscription: Pick<SubscriptionDetail, "status" | "skip_next_cycle">
): {
  skip: boolean
  pause: boolean
  resume: boolean
  cancel: boolean
  editAddress: boolean
  editPayment: boolean
} {
  const open = subscription.status !== "cancelled"
  return {
    skip: subscription.status === "active" && !subscription.skip_next_cycle,
    pause: subscription.status === "active",
    resume: subscription.status === "paused",
    cancel: open,
    editAddress: open,
    editPayment: open,
  }
}

/**
 * Whether a subscription reference names this order as its first order.
 * New subscriptions are SUB-<order code without GR->; a mixed order's later
 * subscriptions add -2, -3 and so on. Ones made before that are
 * SUB-<display id>. All keep working.
 */
export function referenceMatchesOrder(
  reference: string,
  order: { display_id?: number | null; order_code?: string | null }
): boolean {
  const normalized = reference.trim().toUpperCase()
  const code = order.order_code?.trim().toUpperCase().replace(/^GR-/, "")
  if (code) {
    if (normalized === `SUB-${code}`) {
      return true
    }
    const suffixed = new RegExp(`^SUB-${escapeRegExp(code)}-(\\d+)$`).exec(
      normalized
    )
    if (suffixed && Number(suffixed[1]) >= 2) {
      return true
    }
  }
  const legacy = /^SUB-(\d+)$/.exec(normalized)
  return (
    legacy !== null &&
    typeof order.display_id === "number" &&
    Number(legacy[1]) === order.display_id
  )
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

type SubscriptionMatchLike = {
  id: string
  product_id?: string | null
  variant_id?: string | null
}

/**
 * Pairs each subscription line of an order with the subscription it started.
 * The renewal variant can differ from the ordered starter tin, so an exact
 * variant match wins and the product is the fallback.
 */
export function matchSubscriptionsToItems<
  T extends LineLike,
  S extends SubscriptionMatchLike,
>(
  items: readonly T[] | null | undefined,
  subscriptions: readonly S[]
): Array<{ item: T; subscription: S | null }> {
  const remaining = [...subscriptions]
  const allItems = items ?? []

  return allItems.map((item) => {
    let index = item.variant_id
      ? remaining.findIndex((candidate) => candidate.variant_id === item.variant_id)
      : -1
    if (index < 0 && item.product_id) {
      index = remaining.findIndex(
        (candidate) => candidate.product_id === item.product_id
      )
    }
    // A single line and a single subscription are each other's, even when
    // the line payload carries no product or variant ids.
    if (index < 0 && remaining.length === 1 && allItems.length === 1) {
      index = 0
    }
    const subscription = index >= 0 ? remaining.splice(index, 1)[0] : null
    return { item, subscription }
  })
}

type ConsentLineLike = LineLike & {
  title?: string | null
  product_title?: string | null
  variant_title?: string | null
  unit_price?: number | null
  total?: number | null
  variant?: { title?: string | null } | null
}

export type SubscriptionConsentLine = {
  key: string
  productTitle: string
  variantTitle: string | null
  cadenceLabel: string
  renewalPrice: number
  currencyCode: string
  starterToRefill: boolean
}

/**
 * One consent row per subscription line, with the price that line renews at.
 * The cart total is shared with one-time items, so it cannot stand in for a
 * line's renewal price. Null when a line cannot be resolved.
 */
export function buildSubscriptionConsentLines(input: {
  items: readonly ConsentLineLike[] | null | undefined
  offers: readonly SubscriptionOffer[]
  currencyCode?: string | null
}): SubscriptionConsentLine[] | null {
  const lines: SubscriptionConsentLine[] = []

  for (const item of getSubscriptionItems(input.items)) {
    const offer = input.offers.find(
      (candidate) =>
        candidate.product_id === item.product_id &&
        candidate.variant_id === item.variant_id
    )
    const cadence = getItemCadence(item)
    const frequency = cadence
      ? offer?.allowed_frequencies.find(
          (candidate) => cadenceKey(candidate) === cadenceKey(cadence)
        )
      : undefined
    if (!offer || !cadence || !frequency) {
      return null
    }

    const gross = isStarterToRefillOffer(offer)
      ? offer.recurring_unit_amount ?? 0
      : item.unit_price ?? item.total ?? 0

    lines.push({
      key: item.id ?? `${item.variant_id ?? "line"}-${lines.length}`,
      productTitle: item.product_title ?? item.title ?? "Subscription",
      variantTitle: item.variant_title ?? item.variant?.title ?? null,
      cadenceLabel: formatCadence(cadence),
      renewalPrice: subscriptionPrice(gross, frequency.discount),
      currencyCode: offer.recurring_currency_code ?? input.currencyCode ?? "usd",
      starterToRefill: isStarterToRefillOffer(offer),
    })
  }

  return lines.length > 0 ? lines : null
}

/** Orders that belong to a subscription, newest first, with their kind. */
export function matchSubscriptionOrders(
  orders: readonly SubscriptionOrderLike[],
  subscription: Pick<SubscriptionSummary, "id" | "reference">
): Array<{ order: SubscriptionOrderLike; kind: SubscriptionOrderKind }> {
  const matched: Array<{
    order: SubscriptionOrderLike
    kind: SubscriptionOrderKind
  }> = []

  for (const order of orders) {
    if (order.metadata?.subscription_id === subscription.id) {
      matched.push({ order, kind: "renewal" })
    } else if (referenceMatchesOrder(subscription.reference, order)) {
      matched.push({ order, kind: "first" })
    }
  }

  return matched.sort((a, b) =>
    a.order.created_at < b.order.created_at ? 1 : -1
  )
}

const REASON_CATEGORY_LABELS: Record<string, string> = {
  price: "Too expensive",
  product_fit: "Not the right product for me",
  delivery: "Delivery problems",
  billing: "Billing problems",
  temporary_pause: "I need a break",
  switched_competitor: "I switched to another brand",
  other: "Something else",
}

export const CANCELLATION_REASON_CATEGORIES: ReadonlyArray<{
  value: string
  label: string
}> = Object.entries(REASON_CATEGORY_LABELS).map(([value, label]) => ({
  value,
  label,
}))

/** The API requires a non empty reason; the customer's own words come first. */
export function buildCancellationReason(
  category: string,
  notes: string
): string {
  const trimmed = notes.trim()
  if (trimmed) {
    return trimmed
  }
  return REASON_CATEGORY_LABELS[category] ?? "No reason given"
}

export type PaymentMethodUpdateSummary = { updated: number; failed: number }

/** Reads the fan-out counts from the card update response, or null when it has another shape. */
export function parsePaymentMethodUpdateSummary(
  value: unknown
): PaymentMethodUpdateSummary | null {
  if (!value || typeof value !== "object") {
    return null
  }
  const record = value as Record<string, unknown>
  if (!Array.isArray(record.updated_ids) || !Array.isArray(record.failed_ids)) {
    return null
  }
  return { updated: record.updated_ids.length, failed: record.failed_ids.length }
}

/** One card update covers every subscription that shared the old card. */
export function paymentMethodUpdateMessage(
  summary: PaymentMethodUpdateSummary | null
): string {
  if (!summary) {
    return "Your renewals will use this card."
  }
  if (summary.failed > 0) {
    const total = summary.updated + summary.failed
    return `Card updated for ${summary.updated} of ${total} subscriptions. Open the others to update them.`
  }
  if (summary.updated > 1) {
    return `Card updated for ${summary.updated} subscriptions.`
  }
  return "Your renewals will use this card."
}
