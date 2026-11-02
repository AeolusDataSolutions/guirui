import { HttpTypes } from "@medusajs/types"
import { GRAMS_PER_SERVING } from "@lib/brand"

export type Taste = {
  umami: number
  sweet: number
  astringency: number
  body: number
}

export type GradeMeta = {
  level: number
  name: string
  frName?: string
  kind: "matcha" | "hojicha"
  use: string[]
  tastingNotes?: string
  taste?: Taste
}

export const LADDER_COLLECTION = "the-ladder"
export const MATCHA_GRADE_COUNT = 5

export const USE_LABELS: Record<string, string> = {
  latte: "Lattes",
  baking: "Baking",
  usucha: "Usucha (thin tea)",
  koicha: "Koicha (thick tea)",
}

/** Reads the grade fields the catalog seed stores in product metadata. */
export function getGradeMeta(
  product: Pick<HttpTypes.StoreProduct, "metadata"> | null | undefined
): GradeMeta | null {
  const m = product?.metadata as Record<string, unknown> | null | undefined
  const level = Number(m?.grade_level)

  if (!m || !level) {
    return null
  }

  return {
    level,
    name: String(m.grade_name ?? ""),
    frName: m.fr_name ? String(m.fr_name) : undefined,
    kind: m.kind === "hojicha" ? "hojicha" : "matcha",
    use: Array.isArray(m.use) ? (m.use as string[]) : [],
    tastingNotes: m.tasting_notes ? String(m.tasting_notes) : undefined,
    taste: (m.taste as Taste | undefined) ?? undefined,
  }
}

export const gradeCode = (level: number) => String(level).padStart(2, "0")

export const sortByGrade = (products: HttpTypes.StoreProduct[]) =>
  [...products].sort(
    (a, b) =>
      (getGradeMeta(a)?.level ?? 99) - (getGradeMeta(b)?.level ?? 99)
  )

/** Net grams for a variant, from seed metadata or the variant weight. */
export function variantGrams(
  variant: HttpTypes.StoreProductVariant | undefined
): number | null {
  const m = variant?.metadata as Record<string, unknown> | null | undefined
  const grams = Number(m?.net_grams ?? variant?.weight)
  return grams > 0 ? grams : null
}

export function servingsFor(variant: HttpTypes.StoreProductVariant | undefined) {
  const grams = variantGrams(variant)
  return grams ? Math.floor(grams / GRAMS_PER_SERVING) : null
}

/** Price per serving in major units, or null when unknown. */
export function pricePerServing(
  variant: HttpTypes.StoreProductVariant | undefined
): number | null {
  const amount = variant?.calculated_price?.calculated_amount
  const servings = servingsFor(variant)
  if (!amount || !servings) {
    return null
  }
  return amount / servings
}
