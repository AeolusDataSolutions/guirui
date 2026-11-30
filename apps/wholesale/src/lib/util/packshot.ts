const CUTOUT_PATTERN = /-cutout\.webp$/i
const WHOLESALE_CUTOUT_PATTERN = /-1kg-cutout\.webp$/i
const PRODUCT_IMAGE_PREFIX = "/images/products/"
const BACKGROUND_PREFIX = "/images/"

const HTTPS_HOST_PATTERN =
  /^(?:(?:www|store|staging|wholesale|staging-wholesale)\.)?guiruimatcha\.com$/i
const LOCAL_PORTS = new Set(["8000", "8001"])

/**
 * The catalog seed stores absolute URLs for bundled wholesale cut-outs. Serve those from
 * this app's own `public/` folder; any other URL is returned unchanged.
 */
export function resolveProductImage(url: string): string
export function resolveProductImage(url?: string | null): string | undefined
export function resolveProductImage(url?: string | null): string | undefined {
  if (!url) return undefined

  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return url
  }

  const isKnownHost =
    (parsed.protocol === "https:" &&
      parsed.port === "" &&
      HTTPS_HOST_PATTERN.test(parsed.hostname)) ||
    (parsed.protocol === "http:" &&
      parsed.hostname === "localhost" &&
      LOCAL_PORTS.has(parsed.port))
  if (!isKnownHost || parsed.username || parsed.password) return url

  const path = parsed.pathname
  if (
    !path.startsWith(PRODUCT_IMAGE_PREFIX) ||
    path.includes("..") ||
    path.includes("//") ||
    !WHOLESALE_CUTOUT_PATTERN.test(path)
  ) {
    return url
  }

  return `${path}${parsed.search}`
}

/** True when the image path is a transparent product cut-out (`*-cutout.webp`). */
export function isCutoutImage(url?: string | null): boolean {
  if (!url) return false
  const path = url.split(/[?#]/, 1)[0]
  return CUTOUT_PATTERN.test(path)
}

/**
 * Reads `metadata.packshot_background`. Only app-relative `/images/` paths are accepted;
 * anything else (absolute URLs, protocol-relative, traversal) is rejected.
 */
export function getPackshotBackground(
  product?: { metadata?: Record<string, unknown> | null } | null
): string | null {
  const value = product?.metadata?.packshot_background
  if (typeof value !== "string") return null
  if (!value.startsWith(BACKGROUND_PREFIX)) return null
  if (value.includes("..") || value.includes("//") || value.includes("\\")) {
    return null
  }
  return value
}
