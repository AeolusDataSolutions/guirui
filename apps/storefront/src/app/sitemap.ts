import type { MetadataRoute } from "next"

import { isStaging } from "@lib/brand"
import {
  listSitemapCategories,
  listSitemapCollections,
  listSitemapProducts,
  SitemapEntry,
} from "@lib/data/sitemap-entries"
import { family, isFamilyPageReady } from "@lib/family"
import { JOURNAL_ARTICLES } from "@lib/journal/articles"
import { methodPath, PREP_METHOD_ORDER } from "@lib/preparation"
import { canonicalUrl } from "@lib/util/seo"

export const revalidate = 3600

/** Public static pages. "" is the home page. */
const STATIC_PATHS = [
  "",
  "/store",
  "/origin",
  "/quality",
  "/brew",
  "/brew/tools",
  ...PREP_METHOD_ORDER.map(methodPath),
  "/cafes/samples",
  "/journal",
  ...JOURNAL_ARTICLES.map((article) => `/journal/${article.slug}`),
  // Listed only once the family's content is filled in (src/lib/family.ts).
  ...(isFamilyPageReady(family) ? ["/family"] : []),
] as const

const toSitemapItem = (
  prefix: string,
  entry: SitemapEntry
): MetadataRoute.Sitemap[number] => ({
  url: canonicalUrl(`${prefix}/${encodeURIComponent(entry.handle)}`),
  ...(entry.updatedAt ? { lastModified: entry.updatedAt } : {}),
})

/** Collections that now redirect to /store (see next.config.js). */
const RETIRED_COLLECTIONS = new Set(["the-ladder", "sets"])

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (isStaging) {
    return []
  }

  const staticPages: MetadataRoute.Sitemap = STATIC_PATHS.map((path) => ({
    url: canonicalUrl(path),
  }))

  const [products, collections, categories] = await Promise.all([
    listSitemapProducts(),
    listSitemapCollections(),
    listSitemapCategories(),
  ])

  return [
    ...staticPages,
    ...products.map((entry) => toSitemapItem("/products", entry)),
    ...collections
      .filter(({ handle }) => !RETIRED_COLLECTIONS.has(handle))
      .map((entry) => toSitemapItem("/collections", entry)),
    ...categories.map((entry) => toSitemapItem("/categories", entry)),
  ]
}
