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

/** The public refill page uses the existing tea variant's prices, inventory and cart ID. */
export function refillProduct(product?: HttpTypes.StoreProduct): HttpTypes.StoreProduct | undefined {
  if (!product) return

  const handle = refillForTea[product.handle]
  const variant = product.variants?.find(({ metadata }) => metadata?.format === "refill")
  if (!handle || !variant) return

  const image = { id: "refill-cartridge", url: refillCartridgeImage, metadata: null, rank: 0 }
  const tea = product.metadata?.kind === "hojicha" ? "our slow-roasted hojicha" : "our first-harvest ceremonial matcha"
  return {
    ...product,
    handle,
    title: `${product.title} Refill`,
    subtitle: "30 g sealed refill cartridge",
    description: `Refill your Guirui tin with 30 g of ${tea}. This pack contains one all-metal refill cartridge with a foil seal. The outer tin is sold separately.`,
    thumbnail: refillCartridgeImage,
    images: [image],
    options: (product.options ?? []).flatMap((option) => {
      const selection = variant.options?.find((value) => value.option_id === option.id)
      if (!selection) return []
      const values = (option.values ?? []).filter((value) => value.value === selection.value)
      return values.length ? [{ ...option, values }] : []
    }),
    variants: [{ ...variant, thumbnail: refillCartridgeImage, images: [image] }],
    metadata: {
      ...product.metadata,
      packshot_background: null,
      contents: ["30 g of tea powder in a sealed refill cartridge"],
    },
  }
}
export const retailHandles = [...teaHandles, ...teawareHandles]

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
