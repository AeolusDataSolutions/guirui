import { HttpTypes } from "@medusajs/types"

/**
 * Images to show for a variant: the variant's own images when it has any,
 * otherwise every product image. Pure so the server page (first paint) and the
 * client gallery (after a format change) agree.
 */
export function getImagesForVariant(
  product: Pick<HttpTypes.StoreProduct, "images" | "variants">,
  selectedVariantId?: string | null
) {
  if (!selectedVariantId || !product.variants) {
    return product.images ?? []
  }

  const variant = product.variants.find((v) => v.id === selectedVariantId)
  if (!variant || !variant.images?.length) {
    return product.images ?? []
  }

  const ids = new Set(variant.images.map((i) => i.id))
  return product.images?.filter((i) => ids.has(i.id)) ?? []
}
