export type SpecRowId =
  | "grade"
  | "bestFor"
  | "tastingNotes"
  | "ingredients"
  | "origin"
  | "sourcing"
  | "harvest"
  | "netWeight"
  | "servings"
  | "milling"
  | "packaging"
  | "storage"
  | "producer"
  | "sku"
  | "weight"
  | "dimensions"

export type SpecRow = {
  id: SpecRowId
  /** Plain value, when no translation is needed. */
  value?: string
  /** Message key under "Product" plus params, when the value is formatted. */
  valueKey?: "netWeightKg" | "netWeightGrams" | "servingsValue" | "grams" | "measurements"
  valueParams?: Record<string, string | number>
}

export type SpecsProduct = {
  weight?: number | string | null
  height?: number | string | null
  width?: number | string | null
  length?: number | string | null
  metadata?: Record<string, unknown> | null
  variants?: ReadonlyArray<{
    sku?: string | null
    metadata?: Record<string, unknown> | null
  }> | null
}

const TEXT_ROWS: ReadonlyArray<[SpecRowId, string]> = [
  ["grade", "grade"],
  ["bestFor", "best_for"],
  ["tastingNotes", "tasting_notes"],
  ["ingredients", "ingredients"],
  ["origin", "origin"],
  ["sourcing", "sourcing"],
  ["harvest", "harvest"],
]

const TRAILING_TEXT_ROWS: ReadonlyArray<[SpecRowId, string]> = [
  ["milling", "milling"],
  ["packaging", "packaging"],
  ["storage", "storage"],
  ["producer", "producer"],
]

const text = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null

const positive = (value: unknown): number | null => {
  const n = typeof value === "string" && value.trim() ? Number(value) : value
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? n : null
}

const present = (value: unknown): boolean =>
  value !== null && value !== undefined && value !== "" && value !== 0

/**
 * Builds the labelled rows for the Specifications tab. Only known keys are read, so an
 * unknown metadata key is never shown. Rows without a value are omitted.
 */
export function buildSpecRows(product: SpecsProduct): SpecRow[] {
  const metadata = product.metadata ?? {}
  const variant = product.variants?.[0]
  const rows: SpecRow[] = []

  const addText = ([id, key]: readonly [SpecRowId, string]) => {
    const value = text(metadata[key])
    if (value) rows.push({ id, value })
  }

  TEXT_ROWS.forEach(addText)

  const grams = positive(variant?.metadata?.net_grams)
  if (grams) {
    rows.push(
      grams === 1000
        ? { id: "netWeight", valueKey: "netWeightKg" }
        : { id: "netWeight", valueKey: "netWeightGrams", valueParams: { grams } }
    )
  }

  const servings = positive(variant?.metadata?.servings)
  if (servings) {
    rows.push({ id: "servings", valueKey: "servingsValue", valueParams: { count: servings } })
  }

  TRAILING_TEXT_ROWS.forEach(addText)

  // With several variants each row of the order table shows its own SKU.
  const sku = product.variants?.length === 1 ? text(variant?.sku) : null
  if (sku) rows.push({ id: "sku", value: sku })

  if (present(product.weight)) {
    rows.push({ id: "weight", valueKey: "grams", valueParams: { weight: String(product.weight) } })
  }

  if (present(product.height) || present(product.width) || present(product.length)) {
    rows.push({
      id: "dimensions",
      valueKey: "measurements",
      valueParams: {
        height: present(product.height) ? String(product.height) : "–",
        width: present(product.width) ? String(product.width) : "–",
        length: present(product.length) ? String(product.length) : "–",
      },
    })
  }

  return rows
}
