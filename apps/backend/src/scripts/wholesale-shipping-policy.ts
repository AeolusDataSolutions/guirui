import { FREE_SHIPPING_ATTRIBUTE } from "../utils/retail-free-shipping"
import {
  SHIPPING_KIND_ATTRIBUTE,
  SHIPPING_KINDS,
  WHOLESALE_SHIPPING,
  type ShippingCurrency,
} from "../utils/wholesale-shipping"

const CHANNEL_RULE = "sales_channel_id"
const THRESHOLD_RULE = "item_total"
const STANDARD_CODE = "standard"
const OLD_SAMPLE_PROMISE = "One free box per business, with free shipping."
export const SAMPLE_SHIPPING_NOTE = "One free box per business; you pay shipping."

/** The cases that ship free whatever the cart totals; see wholesale-shipping.ts. */
const FREE_KINDS = [SHIPPING_KINDS.firstOrder, SHIPPING_KINDS.standingOrder]

export const FREE_OPTION = {
  name: "Free Shipping",
  type: {
    label: "Free",
    description: "Your first wholesale order, and standing orders.",
    code: "free",
  },
} as const

type Rule = { attribute?: string | null; operator?: string | null; value?: unknown }
type Price = {
  id?: string | null
  currency_code?: string | null
  amount?: unknown
  price_rules?: (Rule | null)[] | null
}

export type ShippingOptionFacts = {
  id: string
  service_zone_id?: string | null
  shipping_profile_id?: string | null
  provider_id?: string | null
  type?: { code?: string | null } | null
  rules?: (Rule | null)[] | null
  price_set?: { id: string; prices?: (Price | null)[] | null } | null
}

type Operator = "gt" | "gte" | "lt" | "lte"
export type NewPrice = {
  currency_code: string
  amount: number
  rules: Record<string, string | { operator: Operator; value: number }[]>
}
type NewRule = {
  attribute: string
  operator: "eq" | "in" | "nin"
  value: string | string[]
}

export type WholesaleShippingPlan = {
  /** The standard option: retail's option, which wholesale carts also use. */
  standardOptionId: string
  priceSetId: string
  remove: string[]
  add: NewPrice[]
  /** Rules to add to the standard option so it stays out of the free cases. */
  addRules: (NewRule & { shipping_option_id: string })[]
  /** The option for the free cases, when it doesn't exist yet. */
  createFree: {
    name: string
    price_type: "flat"
    provider_id: string
    service_zone_id: string
    shipping_profile_id: string
    type: { label: string; description: string; code: string }
    prices: { currency_code: string; amount: number }[]
    rules: NewRule[]
  } | null
}

const isCurrency = (code: string): code is ShippingCurrency =>
  code in WHOLESALE_SHIPPING.standard

const comparable = (value: unknown) =>
  Number.isNaN(Number(value)) ? String(value) : Number(value)

/** A price's rules as comparable text, whatever their order. */
const signature = (
  currency: unknown,
  amount: unknown,
  rules: readonly { attribute: string; operator: string; value: unknown }[],
) =>
  [
    String(currency),
    Number(amount),
    ...rules
      .map(({ attribute, operator, value }) => `${attribute} ${operator} ${comparable(value)}`)
      .sort(),
  ].join("|")

const existingSignature = (price: Price) =>
  signature(
    price.currency_code,
    price.amount,
    (price.price_rules ?? []).flatMap((rule) =>
      rule?.attribute
        ? [{ attribute: rule.attribute, operator: rule.operator ?? "eq", value: rule.value }]
        : [],
    ),
  )

const desiredSignature = ({ currency_code, amount, rules }: NewPrice) =>
  signature(
    currency_code,
    amount,
    Object.entries(rules).flatMap<{ attribute: string; operator: string; value: unknown }>(
      ([attribute, value]) =>
        typeof value === "string"
          ? [{ attribute, operator: "eq", value }]
          : value.map(({ operator, value: limit }) => ({ attribute, operator, value: limit })),
    ),
  )

/**
 * The wholesale prices of the standard option in one currency. They name the
 * wholesale channel and cover the item total without overlap: nothing (the
 * sample box), under the free threshold, and the threshold and above. Each has
 * at least two rules, more than the option's base prices (none), so it wins
 * over them; Medusa ranks matching prices by their number of rules, then by the
 * lowest amount. (Before release 2026-12-10 retail had a one-rule "free over"
 * price too, which these also outranked.)
 */
export function wholesalePrices(currency: ShippingCurrency, channelId: string): NewPrice[] {
  const threshold = WHOLESALE_SHIPPING.freeOver[currency]
  return [
    {
      currency_code: currency,
      amount: WHOLESALE_SHIPPING.sampleOnly[currency],
      rules: { [CHANNEL_RULE]: channelId, [THRESHOLD_RULE]: [{ operator: "lte", value: 0 }] },
    },
    {
      currency_code: currency,
      amount: WHOLESALE_SHIPPING.standard[currency],
      rules: {
        [CHANNEL_RULE]: channelId,
        [THRESHOLD_RULE]: [
          { operator: "gt", value: 0 },
          { operator: "lt", value: threshold },
        ],
      },
    },
    {
      currency_code: currency,
      amount: 0,
      rules: { [CHANNEL_RULE]: channelId, [THRESHOLD_RULE]: [{ operator: "gte", value: threshold }] },
    },
  ]
}

const hasRule = (price: Price, attribute: string) =>
  Boolean(price.price_rules?.some((rule) => rule?.attribute === attribute))

/** The earlier policy: one free price for everything the channel orders. */
const isChannelWideFree = (price: Price, channelId: string) =>
  Number(price.amount) === 0 &&
  price.price_rules?.length === 1 &&
  price.price_rules[0]?.attribute === CHANNEL_RULE &&
  price.price_rules[0]?.value === channelId

/** A price this policy owns: it names the wholesale channel and an item total. */
const isPolicyPrice = (price: Price, channelId: string) =>
  hasRule(price, THRESHOLD_RULE) &&
  Boolean(price.price_rules?.some((rule) => rule?.attribute === CHANNEL_RULE && rule.value === channelId))

/**
 * Plans the wholesale shipping policy. Standard shipping is retail's option:
 * the one with a retail free-over price, or once release 2026-12-10 has taken
 * that price away, the one with code "standard"; express and return options are
 * left alone. The standard option gets the tiered wholesale prices and a rule
 * that hides it from the cases that ship free; a second option, free, is shown
 * in their place. Removes the channel-wide free price from release 2026-12-05
 * and any policy price that no longer matches the amounts, and adds what is
 * missing, so it reaches the same end state from either starting point and on
 * a rerun. Returns null when there is no standard option.
 */
export function planWholesaleShipping(
  options: readonly ShippingOptionFacts[],
  channelId: string,
): WholesaleShippingPlan | null {
  // Several zones can each have a standard option; the one retail prices (and
  // so wholesale carts use) is the one with a retail free-over price, or once
  // that is gone, the one this policy already priced, or else the first coded
  // "standard".
  const hasRetailFree = ({ price_set }: ShippingOptionFacts) =>
    price_set?.prices?.some((p) => p && Number(p.amount) === 0 && hasRule(p, THRESHOLD_RULE) && !isPolicyPrice(p, channelId))
  const hasPolicyPrice = ({ price_set }: ShippingOptionFacts) =>
    price_set?.prices?.some((p) => p && isPolicyPrice(p, channelId))
  const standard =
    options.find(hasRetailFree) ??
    options.find(hasPolicyPrice) ??
    options.find(({ type }) => type?.code === STANDARD_CODE)
  if (!standard?.price_set) {
    return null
  }
  const { price_set } = standard
  const prices = (price_set.prices ?? []).flatMap((price) => (price ? [price] : []))

  const currencies = [
    ...new Set(prices.flatMap((p) => (p.currency_code ? [p.currency_code] : []))),
  ].filter(isCurrency)
  const desired = currencies.flatMap((currency) => wholesalePrices(currency, channelId))
  const wanted = new Set(desired.map(desiredSignature))
  const ours = prices.filter((p) => isPolicyPrice(p, channelId))
  const kept = new Set(ours.filter((p) => wanted.has(existingSignature(p))).map(existingSignature))
  const remove = [
    ...ours.filter((p) => !wanted.has(existingSignature(p))),
    ...prices.filter((p) => isChannelWideFree(p, channelId)),
  ].flatMap((p) => (p.id ? [p.id] : []))
  const add = desired.filter((price) => !kept.has(desiredSignature(price)))

  const rules = (standard.rules ?? []).flatMap((rule) =>
    rule?.attribute && rule.operator
      ? [{ attribute: rule.attribute, operator: rule.operator as NewRule["operator"], value: rule.value as string | string[] }]
      : [],
  )
  const addRules = rules.some(({ attribute }) => attribute === SHIPPING_KIND_ATTRIBUTE)
    ? []
    : [{
        attribute: SHIPPING_KIND_ATTRIBUTE,
        operator: "nin" as const,
        value: [...FREE_KINDS],
        shipping_option_id: standard.id,
      }]

  const freeExists = options.some(
    ({ type, service_zone_id }) =>
      type?.code === FREE_OPTION.type.code && service_zone_id === standard.service_zone_id,
  )
  const { provider_id, service_zone_id, shipping_profile_id } = standard
  const createFree =
    freeExists || !provider_id || !service_zone_id || !shipping_profile_id
      ? null
      : {
          name: FREE_OPTION.name,
          price_type: "flat" as const,
          provider_id,
          service_zone_id,
          shipping_profile_id,
          type: { ...FREE_OPTION.type },
          prices: currencies.map((currency_code) => ({ currency_code, amount: 0 })),
          rules: [
            // Not retail's free shipping rule: it would need the attribute wholesale carts lack.
            ...rules.filter(({ attribute }) => attribute !== FREE_SHIPPING_ATTRIBUTE),
            { attribute: SHIPPING_KIND_ATTRIBUTE, operator: "in" as const, value: [...FREE_KINDS] },
          ],
        }

  return remove.length || add.length || addRules.length || createFree
    ? { standardOptionId: standard.id, priceSetId: price_set.id, remove, add, addRules, createFree }
    : null
}

/**
 * The sample box description without its old free shipping promise, or null when
 * it has no such promise (someone edited it, or it is already current).
 */
export function planSampleDescription(current: string | null | undefined): string | null {
  return current?.includes(OLD_SAMPLE_PROMISE)
    ? current.replace(OLD_SAMPLE_PROMISE, SAMPLE_SHIPPING_NOTE)
    : null
}
