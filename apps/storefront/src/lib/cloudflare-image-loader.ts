type ImageLoaderProps = {
  src: string
  width: number
  quality?: number
}

/**
 * Staging sits behind Cloudflare Access and an origin JWT check. Image
 * Transformations fetches the source image with its own subrequest, which carries no
 * Access cookie or token, so the origin refuses it and every image breaks. Staging
 * therefore serves images directly.
 */
function isStagingHost(hostname: string): boolean {
  return hostname.startsWith("staging.") || hostname.startsWith("staging-")
}

/**
 * Serve raster images through Cloudflare Image Transformations (`format=auto` -> AVIF/WebP)
 * on public deployed HTTPS origins, while passing through directly on localhost, staging
 * and CI smoke tests.
 */
export default function cloudflareImageLoader({
  src,
  width,
  quality,
}: ImageLoaderProps): string {
  if (
    !src ||
    src.startsWith("data:") ||
    src.startsWith("blob:") ||
    src.split("?")[0].toLowerCase().endsWith(".svg")
  ) {
    return src
  }

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || ""
  let isCloudflareOrigin = false
  try {
    const parsed = new URL(baseUrl)
    isCloudflareOrigin =
      parsed.protocol === "https:" &&
      parsed.hostname !== "localhost" &&
      parsed.hostname !== "127.0.0.1" &&
      !isStagingHost(parsed.hostname) &&
      process.env.NEXT_PUBLIC_DEPLOY_ENV !== "staging"
  } catch {
    isCloudflareOrigin = false
  }

  if (!isCloudflareOrigin || src.startsWith("/cdn-cgi/image/")) {
    return src
  }

  const isRelative = src.startsWith("/")
  let isSameZoneUrl = false
  if (!isRelative) {
    try {
      const url = new URL(src)
      isSameZoneUrl =
        url.hostname === "guiruimatcha.com" ||
        url.hostname.endsWith(".guiruimatcha.com")
    } catch {
      isSameZoneUrl = false
    }
  }

  if (!isRelative && !isSameZoneUrl) {
    return src
  }

  const params = `width=${width},quality=${quality ?? 75},format=auto`
  return `/cdn-cgi/image/${params}${isRelative ? src : `/${src}`}`
}
