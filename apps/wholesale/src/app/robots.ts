import { getSiteOrigin } from "@/lib/util/site"
import type { MetadataRoute } from "next"

export default async function robots(): Promise<MetadataRoute.Robots> {
  if (process.env.NEXT_PUBLIC_DEPLOY_ENV === "staging") {
    return { rules: { userAgent: "*", disallow: "/" } }
  }

  const origin = await getSiteOrigin()

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/*/cart", "/*/checkout", "/*/account", "/*/order/"],
    },
    sitemap: `${origin}/sitemap.xml`,
  }
}
