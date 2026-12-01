import type { CatalogPrices } from "./retail-catalog-v3"
import { WHOLESALE_CATALOG } from "./wholesale-catalog"

// Owner's ladder, 2026-12-01: list price below 5 bags of a tea, about 5% off
// from 5 and about 10% off from 10. 25 bags and over are quoted by hand, so the
// last price has no upper limit: without it a bigger order would cost the
// suggested retail price.
export const QUANTITY_DISCOUNTS = [
  { min: 5, percentOff: 5 },
  { min: 10, percentOff: 10 },
] as const

/** A discounted price, rounded to a whole dollar. */
export const discounted = (amount: number, percentOff: number): number =>
  Math.round((amount * (100 - percentOff)) / 100)

type Variant = { id: string; priceSetId: string }

type ListedPrice = {
  id: string
  price_set_id?: string | null
  currency_code?: string | null
  amount?: unknown
  min_quantity?: unknown
  max_quantity?: unknown
  price_rules?: unknown[] | null
}

const firstMin = QUANTITY_DISCOUNTS[0].min

const numberOrNull = (value: unknown) => (value == null ? null : Number(value))

/**
 * Plans the price list changes that add the ladder. A variant is left alone in
 * a currency when someone already gave it quantity prices, or changed its price
 * from the catalog's: the ladder was agreed for those exact prices.
 */
export function planQuantityBreaks(
  variantsBySku: ReadonlyMap<string, Variant>,
  listedPrices: readonly (ListedPrice | null)[],
) {
  const entries = WHOLESALE_CATALOG.flatMap(({ variants: [{ sku }], wholesalePrices }) =>
    (Object.entries(wholesalePrices) as [keyof CatalogPrices, number][]).map(
      ([currency_code, amount]) => ({ sku, currency_code, amount }),
    ),
  )

  const plans = entries.map(({ sku, currency_code, amount }) => {
    const variant = variantsBySku.get(sku)
    const prices = listedPrices.filter(
      (price): price is ListedPrice =>
        price?.price_set_id === variant?.priceSetId &&
        price?.currency_code === currency_code &&
        !price?.price_rules?.length,
    )
    const [base] = prices
    if (
      !variant ||
      prices.length !== 1 ||
      numberOrNull(base.amount) !== amount ||
      (numberOrNull(base.min_quantity) ?? 1) > 1 ||
      base.max_quantity != null
    ) {
      return { update: [], create: [], skipped: [`${sku} ${currency_code}`] }
    }

    const common = { variant_id: variant.id, currency_code }
    return {
      update: [
        { ...common, id: base.id, amount, min_quantity: 1, max_quantity: firstMin - 1 },
      ],
      create: QUANTITY_DISCOUNTS.map(({ min, percentOff }, index) => {
        const next = QUANTITY_DISCOUNTS[index + 1]
        return {
          ...common,
          amount: discounted(amount, percentOff),
          min_quantity: min,
          ...(next ? { max_quantity: next.min - 1 } : {}),
        }
      }),
      skipped: [],
    }
  })

  return {
    update: plans.flatMap(({ update }) => update),
    create: plans.flatMap(({ create }) => create),
    skipped: plans.flatMap(({ skipped }) => skipped),
  }
}
