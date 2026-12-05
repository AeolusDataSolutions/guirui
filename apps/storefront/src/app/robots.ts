import type { MetadataRoute } from "next"

import { isStaging } from "@lib/brand"
import { getCanonicalBase } from "@lib/util/seo"

/** Private areas, both bare and behind the country-code prefix (/us/cart). */
const PRIVATE_PATHS = [
  "cart",
  "checkout",
  "account",
  "order",
  "verify-account",
  "ambassadors/join",
  "ambassadors/status",
]

const DISALLOWED = [
  "/api",
  ...PRIVATE_PATHS.flatMap((path) => [`/${path}`, `/*/${path}`]),
]

export default function robots(): MetadataRoute.Robots {
  if (isStaging) {
    return { rules: [{ userAgent: "*", disallow: "/" }] }
  }

  return {
    rules: [{ userAgent: "*", allow: "/", disallow: DISALLOWED }],
    sitemap: `${getCanonicalBase()}/sitemap.xml`,
  }
}
