const PRIVATE_PATHS = [
  "cart",
  "checkout",
  "account",
  "order",
  "verify-account",
  "ambassadors/join",
  "ambassadors/status",
]

export const STAGING_CONTENT_SIGNAL = "ai-train=no, search=no, ai-input=no"
export const PRODUCTION_CONTENT_SIGNAL = "ai-train=no, search=yes, ai-input=yes"

export type BuildRobotsTxtOptions = {
  isStaging: boolean
  canonicalBase: string
  wholesaleSitemap?: string
}

/**
 * Builds the storefront robots.txt payload with Content-Signal directives.
 */
export function buildRobotsTxt({
  isStaging,
  canonicalBase,
  wholesaleSitemap,
}: BuildRobotsTxtOptions): string {
  if (isStaging) {
    return [
      "User-agent: *",
      `Content-Signal: ${STAGING_CONTENT_SIGNAL}`,
      "Disallow: /",
      "",
    ].join("\n")
  }

  const disallows = [
    "/api",
    "/cdn-cgi/",
    ...PRIVATE_PATHS.flatMap((path) => [`/${path}`, `/*/${path}`]),
  ]

  return [
    "User-agent: *",
    `Content-Signal: ${PRODUCTION_CONTENT_SIGNAL}`,
    "Allow: /",
    ...disallows.map((path) => `Disallow: ${path}`),
    "",
    `Sitemap: ${canonicalBase}/sitemap.xml`,
    ...(wholesaleSitemap ? [`Sitemap: ${wholesaleSitemap}`] : []),
    "",
  ].join("\n")
}
