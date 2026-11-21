import Medusa from "@medusajs/js-sdk"

/**
 * Catalog handles for the sitemap. This uses its own SDK client instead of the
 * shared one in @lib/config because that client reads cookies on every call,
 * which would force the sitemap route to render per request.
 */

export type SitemapEntry = {
  handle: string
  updatedAt?: Date
}

type HandleRecord = {
  handle?: string | null
  updated_at?: string | Date | null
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

  return updatedAt
    ? { handle: record.handle, updatedAt }
    : { handle: record.handle }
}

/** Fetches every page of a Medusa store list endpoint. Throws on API errors. */
const fetchAllHandles = async <K extends string>(
  path: string,
  key: K
): Promise<SitemapEntry[]> => {
  const entries: SitemapEntry[] = []

  for (let page = 0; page < MAX_PAGES; page++) {
    const offset = page * PAGE_SIZE
    const response = await client.client.fetch<ListResponse<K>>(path, {
      method: "GET",
      query: { limit: PAGE_SIZE, offset, fields: "handle,updated_at" },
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
  safely("products", () => fetchAllHandles("/store/products", "products"))

export const listSitemapCollections = () =>
  safely("collections", () =>
    fetchAllHandles("/store/collections", "collections")
  )

export const listSitemapCategories = () =>
  safely("categories", () =>
    fetchAllHandles("/store/product-categories", "product_categories")
  )
