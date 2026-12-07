import type { MetadataRoute } from "next"

import { isStaging } from "@lib/brand"
import {
  listSitemapCategories,
  listSitemapCollections,
  listSitemapCountryCodes,
  listSitemapProducts,
} from "@lib/data/sitemap-entries"
import { family, isFamilyPageReady } from "@lib/family"
import { JOURNAL_ARTICLES } from "@lib/journal/articles"
import { methodPath, PREP_METHOD_ORDER } from "@lib/preparation"
import { refillForTea } from "@lib/retail-catalog"
import { buildAlternates, canonicalUrl } from "@lib/util/seo"

export const revalidate = 3600

/** Public static pages. "" is the home page. */
const STATIC_PATHS = [
  "",
  "/origin",
  "/brew",
  "/brew/tools",
  "/partners",
  "/ambassadors",
  "/faq",
  "/contact",
  "/policies/privacy",
  "/policies/returns",
  "/policies/shipping",
  "/policies/terms",
  ...PREP_METHOD_ORDER.map(methodPath),
  "/journal",
  "/glossary",
  ...JOURNAL_ARTICLES.map((article) => `/journal/${article.slug}`),
  // Listed only once the family's content is filled in (src/lib/family.ts).
  ...(isFamilyPageReady(family) ? ["/family"] : []),
] as const

const toRegionalItems = (
  path: string,
  countries: readonly string[],
  updatedAt?: Date
): MetadataRoute.Sitemap =>
  countries.map((countryCode) => ({
    url: canonicalUrl(path, countryCode),
    ...(updatedAt ? { lastModified: updatedAt } : {}),
    alternates: {
      languages: buildAlternates(path, countryCode, countries).languages,
    },
  }))

/** Collections that now redirect to /store (see next.config.js). */
const RETIRED_COLLECTIONS = new Set(["the-ladder", "sets"])

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (isStaging) {
    return []
  }

  const [countries, products, collections, categories] = await Promise.all([
    listSitemapCountryCodes(),
    listSitemapProducts(),
    listSitemapCollections(),
    listSitemapCategories(),
  ])

  const staticPages: MetadataRoute.Sitemap = STATIC_PATHS.flatMap((path) =>
    toRegionalItems(path, countries)
  )

  const productPages: MetadataRoute.Sitemap = products.flatMap((entry) => {
    const items = toRegionalItems(
      `/products/${encodeURIComponent(entry.handle)}`,
      countries,
      entry.updatedAt
    )
    const refillHandle = entry.hasRefill ? refillForTea[entry.handle] : undefined
    if (!refillHandle) {
      return items
    }
    return [
      ...items,
      ...toRegionalItems(
        `/products/${encodeURIComponent(refillHandle)}`,
        countries,
        entry.updatedAt
      ),
    ]
  })

  return [
    ...staticPages,
    ...productPages,
    ...collections
      .filter(({ handle }) => !RETIRED_COLLECTIONS.has(handle))
      .flatMap((entry) =>
        toRegionalItems(
          `/collections/${encodeURIComponent(entry.handle)}`,
          countries,
          entry.updatedAt
        )
      ),
    ...categories.flatMap((entry) =>
      toRegionalItems(
        `/categories/${encodeURIComponent(entry.handle)}`,
        countries,
        entry.updatedAt
      )
    ),
  ]
}
