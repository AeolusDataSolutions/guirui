import { getImagesForVariant } from "@lib/util/variant-images"
import type { HttpTypes } from "@medusajs/types"

/** The catalog seed stores absolute URLs for these bundled storefront assets. */
export function resolveProductImage(image?: string | null) {
  return image?.replace(
    /^https:\/\/(?:(?:www|store|staging)\.)?guiruimatcha\.com(?=\/images\/products\/)/,
    ""
  )
}

export function getEditorialGalleryImages(
  product: Pick<HttpTypes.StoreProduct, "images" | "variants">,
  selectedVariantId?: string | null
) {
  return getImagesForVariant(product, selectedVariantId).flatMap(({ id, url }) => {
    const src = resolveProductImage(url)
    return src ? [{ id, url: src }] : []
  })
}
