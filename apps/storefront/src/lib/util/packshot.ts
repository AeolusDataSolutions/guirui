const CUTOUT_PATTERN = /-cutout\.webp$/i
const BACKGROUND_PREFIX = "/images/"

/** True when the image path is a transparent product cut-out (`*-cutout.webp`). */
export function isCutoutImage(url?: string | null): boolean {
  if (!url) return false
  const path = url.split(/[?#]/, 1)[0]
  return CUTOUT_PATTERN.test(path)
}

type ProductMetadata = { metadata?: Record<string, unknown> | null } | null

/**
 * Only storefront-relative `/images/` paths are accepted; anything else
 * (absolute URLs, protocol-relative, traversal) is rejected.
 */
function imagePath(product: ProductMetadata | undefined, key: string): string | null {
  const value = product?.metadata?.[key]
  if (typeof value !== "string") return null
  if (!value.startsWith(BACKGROUND_PREFIX)) return null
  if (value.includes("..") || value.includes("//") || value.includes("\\")) return null
  return value
}

/** The photo behind the cut-out on the product page (`metadata.packshot_background`). */
export function getPackshotBackground(product?: ProductMetadata): string | null {
  return imagePath(product, "packshot_background")
}

/** The photo a product card shows on hover or keyboard focus (`metadata.hover_image`). */
export function getHoverImage(product?: ProductMetadata): string | null {
  return imagePath(product, "hover_image")
}
