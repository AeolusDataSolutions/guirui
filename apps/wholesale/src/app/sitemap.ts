import { WHOLESALE_GUIDES } from "@/lib/guides/guides"
import { listRegions } from "@/lib/data/regions"
import {
  DEFAULT_COUNTRY_CODE,
  getDefaultCountryCode,
  getSiteOrigin,
  listCountryCodes,
} from "@/lib/util/site"
import type { MetadataRoute } from "next"

export const dynamic = "force-dynamic"

// The catalog needs a wholesale account, so it stays out of the sitemap.
const PUBLIC_PATHS = [
  "",
  "/apply",
  "/guides",
  ...WHOLESALE_GUIDES.map((guide) => `/guides/${guide.slug}`),
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [origin, regions] = await Promise.all([getSiteOrigin(), listRegions()])
  const revisions = new Map(
    WHOLESALE_GUIDES.map((guide) => [`/guides/${guide.slug}`, guide.updatedAt])
  )
  const countryCodes = listCountryCodes(regions)
  const defaultCountry = getDefaultCountryCode(regions) || DEFAULT_COUNTRY_CODE

  return countryCodes.flatMap((countryCode) =>
    PUBLIC_PATHS.map((path) => ({
      url: `${origin}/${countryCode}${path}`,
      lastModified: revisions.get(path),
      alternates: {
        languages: {
          ...Object.fromEntries(
            countryCodes.map((code) => [
              `en-${code.toUpperCase()}`,
              `${origin}/${code}${path}`,
            ])
          ),
          "x-default": `${origin}/${defaultCountry}${path}`,
        },
      },
    }))
  )
}
