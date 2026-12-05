import { refillCartridgeImage } from "@lib/retail-catalog"
import { getImagesForVariant } from "@lib/util/variant-images"
import type { HttpTypes } from "@medusajs/types"

const sticksPackshot = "/images/products/guirui-sticks-cutout.webp"
const sticksPackshotWithContours = `${sticksPackshot}?finish=fanjing-contours`

type EditorialGalleryImage = {
  id: string
  url: string
  alt?: string
  aspectRatio?: number
}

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
): EditorialGalleryImage[] {
  const variant = product.variants?.find(({ id }) => id === selectedVariantId)
  if (variant?.metadata?.format === "refill") {
    return [{ id: "refill-cartridge", url: refillCartridgeImage }]
  }
  if (variant?.metadata?.format === "sticks") {
    return [
      {
        id: "sticks-contour-detail",
        url: "/images/products/guirui-sticks-contour-detail.webp",
        alt: "Two Guirui sachets with the wordmark and Fanjing contour artwork at opposite ends",
        aspectRatio: 1920 / 1140,
      },
      {
        id: "sticks-contour-pack",
        url: sticksPackshotWithContours,
        alt: "Guirui 12-stick carton with two Fanjing contour sachets",
      },
    ]
  }
  return getImagesForVariant(product, selectedVariantId).flatMap(({ id, url }) => {
    const src = resolveProductImage(url)
    return src ? [{ id, url: src }] : []
  })
}
