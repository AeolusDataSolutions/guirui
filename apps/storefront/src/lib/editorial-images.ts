import { refillCartridgeImage } from "@lib/retail-catalog"
import { getImagesForVariant } from "@lib/util/variant-images"
import type { HttpTypes } from "@medusajs/types"

const sticksPackshot = "/images/products/guirui-sticks-cutout.webp"
const sticksPackshotWithContours = `${sticksPackshot}?finish=fanjing-horizontal-v3`

/** The catalog seed stores absolute URLs for these bundled storefront assets. */
export function resolveProductImage(image?: string | null) {
  const path = image?.replace(
    /^(?:http:\/\/(?:localhost|127\.0\.0\.1):8000|https:\/\/(?:(?:www|store|staging)\.)?guiruimatcha\.com)(?=\/images\/products\/)/,
    ""
  )
  // Refresh cached storefront variants when the same catalog image URL gets new artwork.
  if (
    path === "/images/products/guirui-tin-cutout.webp" ||
    path === "/images/products/guirui-tin-and-refill-cutout.webp"
  ) {
    return `${path}?finish=matte-white-studio-v2`
  }
  if (path === sticksPackshot) {
    return sticksPackshotWithContours
  }
  return path
}

export function getEditorialGalleryImages(
  product: Pick<HttpTypes.StoreProduct, "images" | "variants">,
  selectedVariantId?: string | null
) {
  const variant = product.variants?.find(({ id }) => id === selectedVariantId)
  if (variant?.metadata?.format === "refill") {
    return [{ id: "refill-cartridge", url: refillCartridgeImage }]
  }
  if (variant?.metadata?.format === "sticks") {
    return [{ id: "sticks-contour-pack", url: sticksPackshotWithContours }]
  }
  return getImagesForVariant(product, selectedVariantId).flatMap(({ id, url }) => {
    const src = resolveProductImage(url)
    return src ? [{ id, url: src }] : []
  })
}
