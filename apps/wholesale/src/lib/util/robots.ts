const DISALLOW_PATHS = ["/cdn-cgi/", "/*/cart", "/*/checkout", "/*/account", "/*/order/"]

export const STAGING_CONTENT_SIGNAL = "ai-train=no, search=no, ai-input=no"
export const PRODUCTION_CONTENT_SIGNAL = "ai-train=no, search=yes, ai-input=yes"

export type BuildRobotsTxtOptions = {
  isStaging: boolean
  origin: string
}

/**
 * Builds the wholesale robots.txt payload with Content-Signal directives.
 */
export function buildRobotsTxt({
  isStaging,
  origin,
}: BuildRobotsTxtOptions): string {
  if (isStaging) {
    return [
      "User-agent: *",
      `Content-Signal: ${STAGING_CONTENT_SIGNAL}`,
      "Disallow: /",
      "",
    ].join("\n")
  }

  return [
    "User-agent: *",
    `Content-Signal: ${PRODUCTION_CONTENT_SIGNAL}`,
    "Allow: /",
    // Let crawlers read noindex on the public sign-in page only.
    "Allow: /*/account$",
    "Allow: /*/account?",
    ...DISALLOW_PATHS.map((path) => `Disallow: ${path}`),
    "",
    `Sitemap: ${origin}/sitemap.xml`,
    "",
  ].join("\n")
}
