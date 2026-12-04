import {
  FREE_SHIPPING_ATTRIBUTE,
  FREE_SHIPPING_ELIGIBLE,
  FREE_STANDARD_OPTION,
} from "../utils/retail-free-shipping"

const THRESHOLD_RULE = "item_total"
const CHANNEL_RULE = "sales_channel_id"
const STANDARD_CODE = "standard"
/** Rules on the standard option that belong to other policies, not the store. */
const OTHER_POLICY_RULES = [FREE_SHIPPING_ATTRIBUTE, "wholesale_shipping_kind"]

type Rule = { attribute?: string | null; operator?: string | null; value?: unknown }
type Price = {
  id?: string | null
  currency_code?: string | null
  amount?: unknown
  price_rules?: (Rule | null)[] | null
}

export type RetailOptionFacts = {
  id: string
  service_zone_id?: string | null
  shipping_profile_id?: string | null
  provider_id?: string | null
  type?: { code?: string | null } | null
  rules?: (Rule | null)[] | null
  price_set?: { id: string; prices?: (Price | null)[] | null } | null
}

type NewRule = { attribute: string; operator: "eq" | "in" | "nin"; value: string | string[] }

export type RetailFreeShippingPlan = {
  standardOptionId: string
  /** The "free over an item total" prices, which the free option replaces. */
  removePriceIds: string[]
  /** Hides the standard option from carts that ship free; null when it has it. */
  addStandardRule: (NewRule & { shipping_option_id: string }) | null
  /** The free option, when it doesn't exist yet. */
  createFreeOption: {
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

const hasRule = (price: Price, attribute: string) =>
  Boolean(price.price_rules?.some((rule) => rule?.attribute === attribute))

/**
 * Retail's free price: $0 over an item total, for every channel. Prices that
 * name a sales channel (wholesale) are not retail's and stay.
 */
const isRetailFreeOver = (price: Price) =>
  Number(price.amount) === 0 && hasRule(price, THRESHOLD_RULE) && !hasRule(price, CHANNEL_RULE)

const isStandard = (option: RetailOptionFacts) =>
  option.type?.code === STANDARD_CODE ||
  Boolean(option.price_set?.prices?.some((p) => p && isRetailFreeOver(p)))

/**
 * Plans moving retail free shipping off a standard option's price rule and onto
 * a second option. The price rule compared `item_total`, which includes tax;
 * the options' rules compare an attribute the cart hook computes without tax.
 * The standard option stays for carts that don't ship free, and a free option
 * takes its place for those that do.
 *
 * Every standard option is planned, since each service zone has its own: one
 * with code "standard" or a retail free-over price. A zone that already has a
 * free option doesn't get another. Safe on a rerun: options that are done plan
 * nothing, so the end state returns an empty list.
 */
export function planRetailFreeShipping(
  options: readonly RetailOptionFacts[],
): RetailFreeShippingPlan[] {
  return options.filter(isStandard).flatMap((standard) => {
    const prices = (standard.price_set?.prices ?? []).flatMap((price) => (price ? [price] : []))
    const removePriceIds = prices.filter(isRetailFreeOver).flatMap((p) => (p.id ? [p.id] : []))

    const rules = (standard.rules ?? []).flatMap((rule) =>
      rule?.attribute && rule.operator
        ? [{ attribute: rule.attribute, operator: rule.operator as NewRule["operator"], value: rule.value as string | string[] }]
        : [],
    )
    const addStandardRule = rules.some(({ attribute }) => attribute === FREE_SHIPPING_ATTRIBUTE)
      ? null
      : {
          attribute: FREE_SHIPPING_ATTRIBUTE,
          operator: "nin" as const,
          value: [FREE_SHIPPING_ELIGIBLE],
          shipping_option_id: standard.id,
        }

    const freeExists = options.some(
      ({ type, service_zone_id }) =>
        type?.code === FREE_STANDARD_OPTION.type.code && service_zone_id === standard.service_zone_id,
    )
    const { provider_id, service_zone_id, shipping_profile_id } = standard
    const currencies = [
      ...new Set(prices.flatMap((p) => (p.currency_code ? [p.currency_code] : []))),
    ]
    const createFreeOption =
      freeExists || !provider_id || !service_zone_id || !shipping_profile_id
        ? null
        : {
            name: FREE_STANDARD_OPTION.name,
            price_type: "flat" as const,
            provider_id,
            service_zone_id,
            shipping_profile_id,
            type: { ...FREE_STANDARD_OPTION.type },
            prices: currencies.map((currency_code) => ({ currency_code, amount: 0 })),
            rules: [
              ...rules.filter(({ attribute }) => !OTHER_POLICY_RULES.includes(attribute)),
              { attribute: FREE_SHIPPING_ATTRIBUTE, operator: "eq" as const, value: FREE_SHIPPING_ELIGIBLE },
            ],
          }

    return removePriceIds.length || addStandardRule || createFreeOption
      ? [{ standardOptionId: standard.id, removePriceIds, addStandardRule, createFreeOption }]
      : []
  })
}
