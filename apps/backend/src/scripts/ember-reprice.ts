import { MedusaError } from "@medusajs/framework/utils"
import type { CatalogPrices } from "./retail-catalog-v3"
import { discounted, QUANTITY_DISCOUNTS } from "./wholesale-quantity-breaks"
import { WHOLESALE_CATALOG } from "./wholesale-catalog"

export const EMBER_SKU = "GR-E07-1KG"

/** Prices before the 2026-12-02 raise (owner). */
export const EMBER_PREVIOUS_PRICES = {
  wholesale: { usd: 115, cad: 160 },
  base: { usd: 230, cad: 320 },
} as const satisfies { wholesale: CatalogPrices; base: CatalogPrices }

const emberEntry = WHOLESALE_CATALOG.find(({ variants }) => variants.some(({ sku }) => sku === EMBER_SKU))
const emberVariant = emberEntry?.variants.find(({ sku }) => sku === EMBER_SKU)
if (!emberEntry || !emberVariant) {
  throw new MedusaError(
    MedusaError.Types.NOT_FOUND,
    `Ember reprice: ${EMBER_SKU} is missing from the wholesale catalog.`,
  )
}

/** Prices the catalog holds now. */
export const EMBER_CURRENT_PRICES = {
  wholesale: emberEntry.wholesalePrices,
  base: emberVariant.prices,
} as const satisfies { wholesale: CatalogPrices; base: CatalogPrices }

export type PriceRow = {
  id: string
  currency_code?: string
  amount?: unknown
  min_quantity?: unknown
  max_quantity?: unknown
  price_rules?: readonly unknown[] | null
}

export type RepricedRow = {
  id: string
  currency_code: string | undefined
  amount: number
  min_quantity: number | null
  max_quantity: number | null
}

const numberOrNull = (value: unknown): number | null => (value == null ? null : Number(value))

const priceFor = (prices: CatalogPrices, currency: string | undefined): number | undefined =>
  currency === "usd" || currency === "cad" ? prices[currency] : undefined

type Decision = "update" | "keep" | "skip"

function decide(amount: number, oldAmount: number, newAmount: number): Decision {
  if (amount === newAmount) return "keep"
  return amount === oldAmount ? "update" : "skip"
}

function toRow(row: PriceRow, amount: number): RepricedRow {
  return {
    id: row.id,
    currency_code: row.currency_code,
    amount,
    min_quantity: numberOrNull(row.min_quantity),
    max_quantity: numberOrNull(row.max_quantity),
  }
}

/** The discount a wholesale row carries, or undefined when its tier is unknown. */
function tierPercent(minQuantity: number | null): number | undefined {
  if (minQuantity == null || minQuantity <= 1) return 0
  return QUANTITY_DISCOUNTS.find(({ min }) => min === minQuantity)?.percentOff
}

const atPercent = (amount: number, percentOff: number): number =>
  percentOff === 0 ? amount : discounted(amount, percentOff)

/**
 * Plans the price list updates for Ember. A row is only moved when it still
 * holds the exact old tier price; a hand-edited row is reported and left alone.
 */
export function planPriceListReprice(
  rows: readonly PriceRow[],
  previous: CatalogPrices,
  current: CatalogPrices,
): { update: RepricedRow[]; skipped: string[] } {
  const update: RepricedRow[] = []
  const skipped: string[] = []

  for (const row of rows) {
    if (row.price_rules?.length) continue
    const oldBase = priceFor(previous, row.currency_code)
    const newBase = priceFor(current, row.currency_code)
    const percent = tierPercent(numberOrNull(row.min_quantity))
    if (oldBase === undefined || newBase === undefined || percent === undefined) continue

    const next = atPercent(newBase, percent)
    const decision = decide(Number(row.amount), atPercent(oldBase, percent), next)
    if (decision === "update") update.push(toRow(row, next))
    if (decision === "skip") skipped.push(`${row.currency_code} from ${row.min_quantity ?? 1} (${row.id})`)
  }

  return { update, skipped }
}

/**
 * Plans the variant's base price update. `prices` is every non-list price, since
 * the variant workflow replaces them; only unrestricted rows holding the old
 * price change.
 */
export function planBasePriceReprice(
  rows: readonly PriceRow[],
  previous: CatalogPrices,
  current: CatalogPrices,
): { prices: RepricedRow[]; changed: boolean; skipped: string[] } {
  const skipped: string[] = []
  let changed = false

  const prices = rows.map((row) => {
    const amount = Number(row.amount)
    const unrestricted =
      row.min_quantity == null && row.max_quantity == null && !row.price_rules?.length
    const oldAmount = priceFor(previous, row.currency_code)
    const newAmount = priceFor(current, row.currency_code)
    if (!unrestricted || oldAmount === undefined || newAmount === undefined) return toRow(row, amount)

    const decision = decide(amount, oldAmount, newAmount)
    if (decision === "skip") skipped.push(`${row.currency_code} (${row.id})`)
    if (decision !== "update") return toRow(row, amount)
    changed = true
    return toRow(row, newAmount)
  })

  return { prices, changed, skipped }
}
