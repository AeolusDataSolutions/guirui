const CUTOUT_PATTERN = /-cutout\.webp$/i
const BACKGROUND_PREFIX = "/images/"

/** True when the image path is a transparent product cut-out (`*-cutout.webp`). */
export function isCutoutImage(url?: string | null): boolean {
  if (!url) return false
  const path = url.split(/[?#]/, 1)[0]
  return CUTOUT_PATTERN.test(path)
}

/**
 * Reads `metadata.packshot_background`. Only storefront-relative `/images/` paths
 * are accepted; anything else (absolute URLs, protocol-relative, traversal) is rejected.
 */
export function getPackshotBackground(product?: {
  metadata?: Record<string, unknown> | null
} | null): string | null {
  const value = product?.metadata?.packshot_background
  if (typeof value !== "string") return null
  if (!value.startsWith(BACKGROUND_PREFIX)) return null
  if (value.includes("..") || value.includes("//") || value.includes("\\")) return null
  return value
}
