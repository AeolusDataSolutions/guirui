import type { HttpTypes } from "@medusajs/types"

export const teaHandles = ["ceremonial-matcha", "roasted-hojicha"]
export const teawareHandles = ["ritual-preparation-set"]
export const refillForTea: Readonly<Record<string, string>> = {
  "ceremonial-matcha": "ceremonial-matcha-refill",
  "roasted-hojicha": "roasted-hojicha-refill",
}
export const refillCartridgeImage = "/images/products/guirui-refill-cutout.webp?finish=matte-white-studio-v2"

export function teaForRefill(handle: string) {
  return Object.keys(refillForTea).find((tea) => refillForTea[tea] === handle)
}

/** The refill is a variant of the parent tea; there is no separate product page. */
export function refillVariant(
  product?: Pick<HttpTypes.StoreProduct, "variants">
): HttpTypes.StoreProductVariant | undefined {
  return product?.variants?.find(({ metadata }) => metadata?.format === "refill")
}

export const retailHandles = [...teaHandles, ...teawareHandles]

// Product cards need prices and refill metadata but no inventory, options or variant galleries.
// Variants are requested whole: with region_id set, Medusa drops an explicitly
// listed variants.metadata, and the lineup cannot find the refill without it.
export const productCardFields =
  "id,handle,title,subtitle,thumbnail,metadata,images.url,*variants,*variants.calculated_price"

export function productsInOrder<T extends Pick<HttpTypes.StoreProduct, "handle">>(
  products: T[],
  handles: string[] = retailHandles
) {
  return handles.flatMap((handle) => {
    const product = products.find((entry) => entry.handle === handle)
    return product ? [product] : []
  })
}

export const useLabels: Record<string, string> = {
  usucha: "Usucha (thin tea)",
  koicha: "Koicha (thick tea)",
  latte: "Lattes",
  baking: "Baking",
}

export function isTea(product: Pick<HttpTypes.StoreProduct, "metadata">) {
  return product.metadata?.kind === "matcha" || product.metadata?.kind === "hojicha"
}

export function metadataList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : []
}

export function positiveNumber(value: unknown) {
  const number = typeof value === "number" || typeof value === "string" ? Number(value) : 0
  return Number.isFinite(number) && number > 0 ? number : null
}

export function servingsFor(
  product: Pick<HttpTypes.StoreProduct, "metadata">,
  variant?: HttpTypes.StoreProductVariant
) {
  const grams = positiveNumber(variant?.metadata?.net_grams)
  const gramsPerServing = positiveNumber(product.metadata?.grams_per_serving)
  return grams && gramsPerServing ? grams / gramsPerServing : null
}

export function initialVariant(
  product: Pick<HttpTypes.StoreProduct, "variants">,
  variantId?: string | null
) {
  const variants = product.variants ?? []
  return variants.find(({ id }) => id === variantId)
    ?? variants.find(({ metadata }) => metadata?.format === "tin")
    ?? variants[0]
}
