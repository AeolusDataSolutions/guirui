import { FREE_SHIPPING_ATTRIBUTE } from "../utils/retail-free-shipping"
import {
  ALL_WHOLESALE_KINDS,
  SHIPPING_KIND_ATTRIBUTE,
  SHIPPING_KINDS,
  WHOLESALE_CARRIER_OPTIONS,
  WHOLESALE_COUNTRY_ATTRIBUTE,
  WHOLESALE_SHIPPING,
  type ShippingCurrency,
} from "../utils/wholesale-shipping"

const CHANNEL_RULE = "sales_channel_id"
const THRESHOLD_RULE = "item_total"
const STANDARD_CODE = "standard"
const EXPRESS_CODE = "express"
const OLD_SAMPLE_NOTES = [
  "One free box per business, with free shipping.",
  "One free box per business; you pay shipping.",
] as const
export const SAMPLE_SHIPPING_NOTE = "One free box per business."

/** The cases that ship free whatever the cart totals; see wholesale-shipping.ts. */
const FREE_KINDS = [SHIPPING_KINDS.firstOrder, SHIPPING_KINDS.standingOrder]
const PAID_KINDS = [SHIPPING_KINDS.sampleOnly, SHIPPING_KINDS.standard]

export const FREE_OPTION = {
  name: "Free Shipping",
  type: {
    label: "Free",
    description: "Your first wholesale order, and standing orders.",
    code: "free",
  },
} as const

type Rule = {
  id?: string | null
  attribute?: string | null
  operator?: string | null
  value?: unknown
}
type Price = {
  id?: string | null
  currency_code?: string | null
  amount?: unknown
  price_rules?: (Rule | null)[] | null
}

export type ShippingOptionFacts = {
  id: string
  name?: string | null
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

export type PriceAdjustment = {
  priceSetId: string
  remove: string[]
  add: NewPrice[]
}

export type NewCarrierOption = {
  name: string
  price_type: "flat"
  provider_id: string
  service_zone_id: string
  shipping_profile_id: string
  type: { label: string; description: string; code: string }
  prices: { currency_code: string; amount: number }[]
  rules: NewRule[]
  currency: ShippingCurrency
}

export type WholesaleShippingPlan = {
  /** The standard retail option whose service zone hosts wholesale options. */
  standardOptionId: string
  /** Price adjustments on existing options (cleaning retail standard + updating existing carriers). */
  priceAdjustments: PriceAdjustment[]
  /** Stale rule IDs to delete (e.g. old partial wholesale_shipping_kind nin rule). */
  removeRuleIds: string[]
  /** Rules that hide retail options from wholesale carts and show the carrier options. */
  addRules: (NewRule & { shipping_option_id: string })[]
  /** The wholesale Free Shipping option, when it doesn't exist yet. */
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
  /** Dedicated US / CA wholesale carrier options to create when absent. */
  createCarrierOptions: NewCarrierOption[]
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
 * The wholesale prices of a carrier option in one currency. They name the
 * wholesale channel and cover the item total without overlap: sample-only,
 * under the free threshold, and the threshold and above.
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

const normalizeRuleValues = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.map(String).sort()
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value)
      if (Array.isArray(parsed)) return parsed.map(String).sort()
    } catch {
      return [value]
    }
    return [value]
  }
  return []
}

const WHOLESALE_OPTION_CODES: readonly string[] = [
  FREE_OPTION.type.code,
  ...Object.values(WHOLESALE_CARRIER_OPTIONS).map(({ type }) => type.code),
]
const isWholesaleOptionCode = (code: string | null | undefined) =>
  Boolean(code && WHOLESALE_OPTION_CODES.includes(code))

/**
 * Makes one `wholesale_shipping_kind` rule the only one on an option. Returns
 * the rules to remove and add, both empty when it is already right.
 */
const planKindRule = (
  option: ShippingOptionFacts,
  operator: "in" | "nin",
  kinds: readonly string[],
): { remove: string[]; add: (NewRule & { shipping_option_id: string })[] } => {
  const existing = (option.rules ?? []).flatMap((rule) =>
    rule?.attribute === SHIPPING_KIND_ATTRIBUTE ? [rule] : [],
  )
  const expected = [...kinds].sort()
  const actual = normalizeRuleValues(existing[0]?.value)
  const valid =
    existing.length === 1 &&
    existing[0].operator === operator &&
    actual.length === expected.length &&
    actual.every((value, i) => value === expected[i])
  return valid
    ? { remove: [], add: [] }
    : {
        remove: existing.flatMap(({ id }) => (id ? [id] : [])),
        add: [
          {
            attribute: SHIPPING_KIND_ATTRIBUTE,
            operator,
            value: [...kinds],
            shipping_option_id: option.id,
          },
        ],
      }
}

/**
 * Plans the wholesale shipping policy:
 * 1. Hides retail Standard & Express options from all wholesale carts via
 *    `wholesale_shipping_kind nin ALL_WHOLESALE_KINDS` and removes any old
 *    wholesale channel prices from retail Standard.
 * 2. Keeps or creates the wholesale `Free Shipping` option for first paid
 *    orders and standing orders.
 * 3. Creates or updates dedicated regional wholesale carrier options:
 *    - US: `USPS Ground Advantage` ($13.65 USD flat, free >= $250)
 *    - CA: `Canada Post Standard Parcel` ($15.95 CAD flat, free >= $350)
 *    A carrier option that was hidden or lost its prices is repaired.
 */
export function planWholesaleShipping(
  options: readonly ShippingOptionFacts[],
  channelId: string,
): WholesaleShippingPlan | null {
  const hasRetailFree = ({ price_set }: ShippingOptionFacts) =>
    price_set?.prices?.some((p) => p && Number(p.amount) === 0 && hasRule(p, THRESHOLD_RULE) && !isPolicyPrice(p, channelId))
  const hasPolicyPrice = ({ price_set }: ShippingOptionFacts) =>
    price_set?.prices?.some((p) => p && isPolicyPrice(p, channelId))
  // Carrier options carry policy prices too, so they must never be taken for
  // the retail one: that would strip their prices and hide them (LEON-510).
  const retailOptions = options.filter(({ type }) => !isWholesaleOptionCode(type?.code))
  const standard =
    retailOptions.find(hasRetailFree) ??
    retailOptions.find(hasPolicyPrice) ??
    retailOptions.find(({ type }) => type?.code === STANDARD_CODE)
  if (!standard?.price_set) {
    return null
  }

  const priceAdjustments: PriceAdjustment[] = []
  const removeRuleIds: string[] = []
  const addRules: (NewRule & { shipping_option_id: string })[] = []

  // Clean old wholesale prices off retail's standard option.
  const standardPrices = (standard.price_set.prices ?? []).flatMap((p) => (p ? [p] : []))
  const currencies = [
    ...new Set(standardPrices.flatMap((p) => (p.currency_code ? [p.currency_code] : []))),
  ].filter(isCurrency)
  const staleStandardPriceIds = standardPrices
    .filter((p) => isPolicyPrice(p, channelId) || isChannelWideFree(p, channelId))
    .flatMap((p) => (p.id ? [p.id] : []))
  if (staleStandardPriceIds.length) {
    priceAdjustments.push({
      priceSetId: standard.price_set.id,
      remove: staleStandardPriceIds,
      add: [],
    })
  }

  // Hide retail standard + express options in the same zone from all wholesale carts.
  const retailOptionsToHide = options.filter(
    (opt) =>
      opt.service_zone_id === standard.service_zone_id &&
      (opt.id === standard.id || opt.type?.code === EXPRESS_CODE),
  )
  for (const opt of retailOptionsToHide) {
    const kindRule = planKindRule(opt, "nin", ALL_WHOLESALE_KINDS)
    removeRuleIds.push(...kindRule.remove)
    addRules.push(...kindRule.add)
  }

  const baseRules = (standard.rules ?? []).flatMap((rule) =>
    rule?.attribute && rule.operator
      ? [{ attribute: rule.attribute, operator: rule.operator as NewRule["operator"], value: rule.value as string | string[] }]
      : [],
  )
  const cleanRetailBaseRules = baseRules.filter(
    ({ attribute }) =>
      attribute !== FREE_SHIPPING_ATTRIBUTE &&
      attribute !== SHIPPING_KIND_ATTRIBUTE &&
      attribute !== WHOLESALE_COUNTRY_ATTRIBUTE,
  )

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
            ...cleanRetailBaseRules,
            { attribute: SHIPPING_KIND_ATTRIBUTE, operator: "in" as const, value: [...FREE_KINDS] },
          ],
        }

  const createCarrierOptions: NewCarrierOption[] = []
  const carrierList = Object.values(WHOLESALE_CARRIER_OPTIONS).filter((c) =>
    currencies.includes(c.currency),
  )

  for (const carrier of carrierList) {
    const existing = options.find(
      ({ type, service_zone_id: zoneId }) =>
        type?.code === carrier.type.code && zoneId === standard.service_zone_id,
    )
    if (!existing) {
      if (provider_id && service_zone_id && shipping_profile_id) {
        createCarrierOptions.push({
          name: carrier.name,
          price_type: "flat",
          provider_id,
          service_zone_id,
          shipping_profile_id,
          type: { ...carrier.type },
          prices: [{ currency_code: carrier.currency, amount: WHOLESALE_SHIPPING.standard[carrier.currency] }],
          rules: [
            ...cleanRetailBaseRules,
            { attribute: SHIPPING_KIND_ATTRIBUTE, operator: "in", value: [...PAID_KINDS] },
            { attribute: WHOLESALE_COUNTRY_ATTRIBUTE, operator: "eq", value: carrier.country },
          ],
          currency: carrier.currency,
        })
      }
      continue
    }

    const kindRule = planKindRule(existing, "in", PAID_KINDS)
    removeRuleIds.push(...kindRule.remove)
    addRules.push(...kindRule.add)

    if (existing.price_set) {
      const existingPrices = (existing.price_set.prices ?? []).flatMap((p) => (p ? [p] : []))
      const desired = wholesalePrices(carrier.currency, channelId)
      const wanted = new Set(desired.map(desiredSignature))
      const ours = existingPrices.filter((p) => isPolicyPrice(p, channelId))
      const kept = new Set(
        ours.filter((p) => wanted.has(existingSignature(p))).map(existingSignature),
      )
      const remove = ours
        .filter((p) => !wanted.has(existingSignature(p)))
        .flatMap((p) => (p.id ? [p.id] : []))
      const add = desired.filter((p) => !kept.has(desiredSignature(p)))
      if (remove.length || add.length) {
        priceAdjustments.push({ priceSetId: existing.price_set.id, remove, add })
      }
    }
  }

  return priceAdjustments.length ||
    removeRuleIds.length ||
    addRules.length ||
    createFree ||
    createCarrierOptions.length
    ? {
        standardOptionId: standard.id,
        priceAdjustments,
        removeRuleIds,
        addRules,
        createFree,
        createCarrierOptions,
      }
    : null
}

/**
 * The sample box description without legacy shipping qualifiers, or null when it
 * already matches or was hand-edited.
 */
export function planSampleDescription(current: string | null | undefined): string | null {
  if (!current) return null
  const legacy = OLD_SAMPLE_NOTES.find((note) => current.includes(note))
  return legacy ? current.replace(legacy, SAMPLE_SHIPPING_NOTE) : null
}
