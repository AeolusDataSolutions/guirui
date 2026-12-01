import { addMonths, firstShipOn, todayIn } from "./dates"
import { parseChoice } from "./choice"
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

/**
 * What to create for a placed order, or null when it does not qualify: the
 * switch is off, the order is not a Wholesale order of an approved company, no
 * valid choice was made on its cart, no card was saved, or nothing priced and
 * not a sample is left. Held prices are today's prices for the quantities
 * ordered, kept for six months.
 */
export async function planStandingOrder(
  facts: OrderFacts,
  env: Env,
  priceBreaks: PriceBreaksLookup,
): Promise<StandingOrderPlan | null> {
  const choice = parseChoice(facts.cart?.metadata?.standing_order)
  const card = savedCardFrom(
    (facts.payment_collections ?? []).flatMap(({ payments }) => payments ?? []),
    { allowManual: env.NODE_ENV === "test" },
  )
  const company = facts.customer?.employee?.company
  const shippingAddress = addressOf(facts.shipping_address)
  const quantities = paidQuantities(facts)

  if (
    !isEnabled(env) ||
    // An order placed by a run never starts another standing order.
    facts.cart?.metadata?.[RUN_ID_METADATA_KEY] ||
    !choice ||
    !card ||
    !shippingAddress ||
    !quantities.size ||
    !facts.customer_id ||
    !facts.region_id ||
    !company?.id ||
    !isWholesaleChannel(facts.sales_channel) ||
    !decideWholesaleCartAccess({
      sales_channel: facts.sales_channel,
      customer_id: facts.customer_id,
      customer: facts.customer,
    }).allowed
  ) {
    return null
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
    return null
  }

  const shipOn = firstShipOn(orderedOn, choice.weeks, choice.day)
  return {
    customer_id: facts.customer_id,
    company_id: company.id,
    source_order_id: facts.id,
    region_id: facts.region_id,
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
}
