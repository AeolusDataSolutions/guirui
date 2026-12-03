import { listRegions } from "@/lib/data/regions"
import { getSiteOrigin, listCountryCodes } from "@/lib/util/site"
import type { MetadataRoute } from "next"

export const dynamic = "force-dynamic"

// The catalog needs a wholesale account, so it stays out of the sitemap.
const PUBLIC_PATHS = ["", "/apply", "/samples"]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [origin, regions] = await Promise.all([getSiteOrigin(), listRegions()])

  return listCountryCodes(regions).flatMap((countryCode) =>
    PUBLIC_PATHS.map((path) => ({ url: `${origin}/${countryCode}${path}` }))
  )
}
