import type { MetadataRoute } from "next"

import { isStaging } from "@lib/brand"
import {
  listSitemapCategories,
  listSitemapCollections,
  listSitemapCountryCodes,
  listSitemapProducts,
} from "@lib/data/sitemap-entries"
import { family, isFamilyPageReady } from "@lib/family"
import { referencePages } from "@lib/journal/reference-pages"
import { JOURNAL_ARTICLES } from "@lib/journal/articles"
import { methodPath, PREP_METHOD_ORDER, PREP_METHODS } from "@lib/preparation"
import { BREW_MODIFIED_AT } from "@lib/preparation/structured-data"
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
  "/journal",
  "/glossary",
  // Listed only once the family's content is filled in (src/lib/family.ts).
  ...(isFamilyPageReady(family) ? ["/family"] : []),
] as const

// Content revisions only. Deploying the same content must not advance lastmod.
const revisions: Partial<Record<string, string>> = {
  "": "2026-12-20",
  "/brew": BREW_MODIFIED_AT,
  ...Object.fromEntries(
    Object.entries(referencePages).map(([path, page]) => [path, page.dateModified])
  ),
  "/journal": JOURNAL_ARTICLES.map((a) => a.updatedAt ?? a.publishedAt).sort().pop(),
}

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

  const staticPages: MetadataRoute.Sitemap = STATIC_PATHS.flatMap((path) => {
    const revision = revisions[path]
    return toRegionalItems(path, countries, revision ? new Date(revision) : undefined)
  })

  const productPages: MetadataRoute.Sitemap = products.flatMap((entry) => {
    return toRegionalItems(
      `/products/${encodeURIComponent(entry.handle)}`,
      countries,
      entry.updatedAt
    )
  })

  return [
    ...staticPages,
    ...PREP_METHOD_ORDER.flatMap((id) =>
      toRegionalItems(methodPath(id), countries, new Date(PREP_METHODS[id].updatedAt))
    ),
    ...JOURNAL_ARTICLES.flatMap((article) =>
      toRegionalItems(
        `/journal/${article.slug}`,
        countries,
        new Date(article.updatedAt ?? article.publishedAt)
      )
    ),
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
