import { addMonths, firstShipOn, todayIn } from "./dates"
import { parseChoice, type Choice } from "./choice"
import { isEnabled, percentOff, unitPrice } from "./pricing"
import { RUN_ID_METADATA_KEY } from "./reserved-metadata"
import { savedCardFrom, type PaymentLike } from "./saved-card"
import { decideWholesaleCartAccess } from "../wholesale-gate"
import { isSampleProduct } from "../wholesale-samples"
import { isWholesaleChannel, type SalesChannelLike } from "../wholesale"
import type { PriceBreak } from "../wholesale-price-breaks"

/** How long a repeat order keeps the price it started with. */
const HOLD_MONTHS = 6

const ADDRESS_FIELDS = [
  "first_name",
  "last_name",
  "company",
  "address_1",
  "address_2",
  "city",
  "country_code",
  "province",
  "postal_code",
  "phone",
] as const

/** A placed order with what a standing order needs from it. */
export type OrderFacts = {
  id: string
  created_at: string | Date
  customer_id?: string | null
  region_id?: string | null
  currency_code: string
  sales_channel?: SalesChannelLike
  customer?: {
    employee?: { company?: { id?: string | null; status?: string | null } | null } | null
  } | null
  shipping_address?: Record<string, unknown> | null
  items?: {
    variant_id?: string | null
    quantity: unknown
    product?: { metadata?: Record<string, unknown> | null } | null
  }[] | null
  /** The cart the order was placed from. */
  cart?: { metadata?: Record<string, unknown> | null } | null
  payment_collections?: { payments?: PaymentLike[] | null }[] | null
}

export type StandingOrderPlan = {
  customer_id: string
  company_id: string
  source_order_id: string
  region_id: string
  currency_code: string
  cadence_weeks: number
  ship_day: number
  next_ship_on: string
  shipping_address: Record<string, unknown>
  provider_id: string
  payment_method_id: string | null
  card_brand: string | null
  card_last4: string | null
  consent_version: string
  consented_at: Date
  items: { variant_id: string; quantity: number; held_amount: number; held_until: string }[]
  runs: { ship_on: string; status: "scheduled" }[]
}

type Env = Record<string, string | undefined>
export type PriceBreaksLookup = (variantIds: string[]) => Promise<Record<string, PriceBreak[]>>

/** Paid variants on the order with quantities added up, in order of first use. */
const paidQuantities = (facts: OrderFacts): Map<string, number> => {
  const quantities = new Map<string, number>()
  for (const { variant_id, quantity, product } of facts.items ?? []) {
    if (variant_id && !isSampleProduct(product)) {
      quantities.set(variant_id, (quantities.get(variant_id) ?? 0) + Number(quantity))
    }
  }
  return quantities
}

const addressOf = (address: Record<string, unknown> | null | undefined) => {
  const picked = Object.fromEntries(
    ADDRESS_FIELDS.flatMap((field) =>
      address?.[field] == null ? [] : [[field, address[field]]],
    ),
  )
  return Object.keys(picked).length ? picked : null
}

/** Why a cart's valid "Repeat this order" choice started no standing order. Owner-facing codes. */
export const NOT_STARTED_REASONS = {
  off: "switch_off",
  noCard: "no_saved_card",
  notCard: "not_a_card",
  company: "company_not_approved",
  order: "order_not_eligible",
  nothing: "nothing_repeatable",
} as const

export type NotStartedReason = (typeof NOT_STARTED_REASONS)[keyof typeof NOT_STARTED_REASONS]

/**
 * A plan, or why there is none. `reason` is null when nothing was asked for:
 * no valid choice on the cart, or an order placed by a run.
 */
export type PlanResult =
  | { plan: StandingOrderPlan; reason: null }
  | { plan: null; reason: NotStartedReason | null }

/** The buyer's valid choice on the order's cart; null with none, or for an order a run placed. */
export const repeatChoiceOf = (cart: OrderFacts["cart"]): Choice | null =>
  // An order placed by a run never starts another standing order.
  cart?.metadata?.[RUN_ID_METADATA_KEY] ? null : parseChoice(cart?.metadata?.standing_order)

const notStarted = (reason: NotStartedReason | null): PlanResult => ({ plan: null, reason })

/** Why an order with a valid choice does not qualify, before any price is read, or null. */
function qualifyingProblem(
  facts: OrderFacts,
  env: Env,
  card: unknown,
  shippingAddress: unknown,
  quantities: Map<string, number>,
): NotStartedReason | null {
  const company = facts.customer?.employee?.company
  if (!isEnabled(env)) {
    return NOT_STARTED_REASONS.off
  }
  if (!isWholesaleChannel(facts.sales_channel) || !facts.customer_id || !facts.region_id || !shippingAddress) {
    return NOT_STARTED_REASONS.order
  }
  const access = decideWholesaleCartAccess({
    sales_channel: facts.sales_channel,
    customer_id: facts.customer_id,
    customer: facts.customer,
  })
  if (!company?.id || !access.allowed) {
    return NOT_STARTED_REASONS.company
  }
  // Before the card: an order of only the free sample box has no payment at all.
  if (!quantities.size) {
    return NOT_STARTED_REASONS.nothing
  }
  return card ? null : NOT_STARTED_REASONS.noCard
}

/**
 * What to create for a placed order, or why nothing is: the switch is off, the
 * order is not a Wholesale order of an approved company, no card was saved, or
 * nothing priced and not a sample is left. No valid choice on its cart, or an
 * order placed by a run, gives no reason. Held prices are today's prices for
 * the quantities ordered, kept for six months.
 */
export async function planStandingOrder(
  facts: OrderFacts,
  env: Env,
  priceBreaks: PriceBreaksLookup,
): Promise<PlanResult> {
  const choice = repeatChoiceOf(facts.cart)
  if (!choice) {
    return notStarted(null)
  }
  const card = savedCardFrom(
    (facts.payment_collections ?? []).flatMap(({ payments }) => payments ?? []),
    { allowManual: env.NODE_ENV === "test" },
  )
  const shippingAddress = addressOf(facts.shipping_address)
  const quantities = paidQuantities(facts)
  const problem = qualifyingProblem(facts, env, card, shippingAddress, quantities)
  if (problem || !card || !shippingAddress) {
    return notStarted(problem ?? NOT_STARTED_REASONS.order)
  }

  const orderedOn = todayIn(new Date(facts.created_at))
  const discount = percentOff(env)
  const breaks = await priceBreaks([...quantities.keys()])
  const items = [...quantities].flatMap(([variant_id, quantity]) => {
    const held = unitPrice({
      breaks: breaks[variant_id] ?? [],
      quantity,
      percentOff: discount,
      on: orderedOn,
    })
    return held === null
      ? []
      : [{ variant_id, quantity, held_amount: held, held_until: addMonths(orderedOn, HOLD_MONTHS) }]
  })
  if (!items.length) {
    return notStarted(NOT_STARTED_REASONS.nothing)
  }

  const shipOn = firstShipOn(orderedOn, choice.weeks, choice.day)
  const plan: StandingOrderPlan = {
    customer_id: facts.customer_id as string,
    company_id: facts.customer?.employee?.company?.id as string,
    source_order_id: facts.id,
    region_id: facts.region_id as string,
    currency_code: facts.currency_code,
    cadence_weeks: choice.weeks,
    ship_day: choice.day,
    next_ship_on: shipOn,
    shipping_address: shippingAddress,
    ...card,
    consent_version: choice.consent_version,
    consented_at: new Date(facts.created_at),
    items,
    runs: [{ ship_on: shipOn, status: "scheduled" }],
  }
  return { plan, reason: null }
}
