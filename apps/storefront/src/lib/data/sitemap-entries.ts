import { SUPPORTED_COUNTRIES } from "@lib/util/seo"
import Medusa from "@medusajs/js-sdk"

/**
 * Catalog handles for the sitemap. This uses its own SDK client instead of the
 * shared one in @lib/config because that client reads cookies on every call,
 * which would force the sitemap route to render per request.
 */

export type SitemapEntry = {
  handle: string
  updatedAt?: Date
  hasRefill?: boolean
}

type VariantRecord = {
  metadata?: Record<string, unknown> | null
}

type HandleRecord = {
  handle?: string | null
  updated_at?: string | Date | null
  variants?: VariantRecord[] | null
}

type ListResponse<K extends string> = { count?: number } & {
  [P in K]?: HandleRecord[]
}

const PAGE_SIZE = 100
/** Hard stop so a misbehaving backend cannot loop forever (100 x 100 items). */
const MAX_PAGES = 100
const REVALIDATE_SECONDS = 3600

const client = new Medusa({
  baseUrl:
    process.env.MEDUSA_INTERNAL_BACKEND_URL ||
    process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ||
    "http://localhost:9000",
  publishableKey: process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY,
})

const toEntry = (record: HandleRecord): SitemapEntry | null => {
  if (!record.handle) {
    return null
  }

  const parsed = record.updated_at ? new Date(record.updated_at) : null
  const updatedAt =
    parsed && !Number.isNaN(parsed.getTime()) ? parsed : undefined
  const hasRefill = record.variants?.some(
    (variant) => variant.metadata?.format === "refill"
  )

  return {
    handle: record.handle,
    ...(updatedAt ? { updatedAt } : {}),
    ...(hasRefill ? { hasRefill: true } : {}),
  }
}

/** Fetches every page of a Medusa store list endpoint. Throws on API errors. */
const fetchAllHandles = async <K extends string>(
  path: string,
  key: K,
  fields: string = "handle,updated_at"
): Promise<SitemapEntry[]> => {
  const entries: SitemapEntry[] = []

  for (let page = 0; page < MAX_PAGES; page++) {
    const offset = page * PAGE_SIZE
    const response = await client.client.fetch<ListResponse<K>>(path, {
      method: "GET",
      query: { limit: PAGE_SIZE, offset, fields },
      next: { revalidate: REVALIDATE_SECONDS },
    })

    const records = response[key] ?? []
    entries.push(
      ...records.flatMap((record) => {
        const entry = toEntry(record)
        return entry ? [entry] : []
      })
    )

    const total = response.count ?? 0
    if (records.length < PAGE_SIZE || offset + records.length >= total) {
      return entries
    }
  }

  console.error(
    `[sitemap] ${path}: stopped after ${MAX_PAGES} pages, list may be truncated`
  )
  return entries
}

/** Runs one fetch; logs and returns [] on failure so the sitemap still builds. */
const safely = async (
  label: string,
  load: () => Promise<SitemapEntry[]>
): Promise<SitemapEntry[]> => {
  try {
    return await load()
  } catch (error) {
    console.error(`[sitemap] failed to load ${label}:`, error)
    return []
  }
}

export const listSitemapProducts = () =>
  safely("products", () =>
    fetchAllHandles("/store/products", "products", "handle,updated_at,*variants")
  )

export const listSitemapCollections = () =>
  safely("collections", () =>
    fetchAllHandles("/store/collections", "collections")
  )

export const listSitemapCategories = () =>
  safely("categories", () =>
    fetchAllHandles("/store/product-categories", "product_categories")
  )

export const listSitemapCountryCodes = async (): Promise<string[]> => {
  try {
    const response = await client.client.fetch<{
      regions?: { countries?: { iso_2?: string | null }[] | null }[]
    }>("/store/regions", {
      method: "GET",
      next: { revalidate: REVALIDATE_SECONDS },
    })

    const codes = Array.from(
      new Set(
        (response.regions ?? []).flatMap((region) =>
          (region.countries ?? [])
            .map((country) => country.iso_2?.trim().toLowerCase())
            .filter((code): code is string => !!code && /^[a-z]{2}$/.test(code))
        )
      )
    )

    return codes.length > 0 ? codes : [...SUPPORTED_COUNTRIES]
  } catch (error) {
    console.error("[sitemap] failed to load regions:", error)
    return [...SUPPORTED_COUNTRIES]
  }
}
