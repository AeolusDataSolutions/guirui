import type { CatalogVariant } from "@/types/standing-order"

/** Product names by variant id, for naming the lines of a standing order. */
export const namesByVariant = (
  catalog: readonly CatalogVariant[]
): ReadonlyMap<string, string> =>
  new Map(catalog.map((variant) => [variant.variant_id, variant.label]))
