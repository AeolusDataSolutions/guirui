const CUTOUT_PATTERN = /-cutout\.webp$/i
const WHOLESALE_CUTOUT_PATTERN = /-(?:1kg|20g)-cutout\.webp$/i
const PRODUCT_IMAGE_PREFIX = "/images/products/"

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

// These seven bundled grid files are 400px-wide derivatives. Remote and
// future products keep their original images until derivatives exist.
export function gridCutout(src: string): string | undefined {
  const path = src.split(/[?#]/, 1)[0]
  if (!/^\/images\/products\/(?:(?:mist|dew|grove|ridge|summit)-matcha-1kg|ember-hojicha-1kg|sample-box-20g)-cutout\.webp$/.test(path)) {
    return undefined
  }
  return src.replace(PRODUCT_IMAGE_PREFIX, PRODUCT_IMAGE_PREFIX + "grid/")
}
