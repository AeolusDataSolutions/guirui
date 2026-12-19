import type { HttpTypes } from "@medusajs/types"

import { productsInOrder, retailHandles } from "@lib/retail-catalog"
import { convertToLocale } from "@lib/util/money"

export type RetailSearchProduct = Pick<
  HttpTypes.StoreProduct,
  "id" | "title" | "subtitle" | "description" | "handle" | "thumbnail"
> & {
  tags?: Array<{ value?: string | null }> | null
  categories?: Array<{ name?: string | null }> | null
  variants?: Array<{
    title?: string | null
    calculated_price?: {
      calculated_amount?: number | null
      currency_code?: string | null
    } | null
  }> | null
}

/**
 * Lightweight domain synonyms so everyday customer terms match the catalog
 * even when the copy uses Japanese tea terminology (e.g. "chawan" for bowl).
 */
const SEARCH_SYNONYMS: Readonly<Record<string, readonly string[]>> = {
  bowl: ["chawan"],
  chawan: ["bowl"],
  scoop: ["spoon", "chashaku"],
  spoon: ["scoop", "chashaku"],
  chashaku: ["spoon", "scoop"],
  whisk: ["chasen"],
  chasen: ["whisk"],
  hojicha: ["houjicha", "roasted"],
  houjicha: ["hojicha", "roasted"],
  roasted: ["hojicha", "houjicha"],
  starter: ["ritual", "set", "preparation"],
  kit: ["set", "preparation"],
  tools: ["set", "whisk", "chawan", "spoon"],
  teaware: ["set", "whisk", "chawan", "spoon", "stand"],
}

function normalizeText(value: string | null | undefined): string {
  return (value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

function tokenize(query: string): string[] {
  return normalizeText(query)
    .split(/\s+/)
    .filter(Boolean)
}

function tokenMatches(text: string, token: string): boolean {
  if (text.includes(token)) {
    return true
  }
  const synonyms = SEARCH_SYNONYMS[token]
  if (!synonyms) {
    return false
  }
  return synonyms.some((synonym) => text.includes(synonym))
}

function buildSearchFields(product: RetailSearchProduct) {
  const title = normalizeText(product.title)
  const secondary = normalizeText(
    [
      product.subtitle,
      product.handle?.replace(/-/g, " "),
      ...(product.tags ?? []).map((t) => t?.value),
      ...(product.categories ?? []).map((c) => c?.name),
      ...(product.variants ?? []).map((v) => v?.title),
    ]
      .filter(Boolean)
      .join(" ")
  )
  const description = normalizeText(product.description)
  const combined = [title, secondary, description].filter(Boolean).join(" ")
  return { title, secondary, description, combined }
}

/**
 * Filters and ranks live retail products against a free-text query.
 * Every query token (or a known synonym) must match.
 */
export function matchRetailSearchProducts(
  products: RetailSearchProduct[],
  query: string
): RetailSearchProduct[] {
  const tokens = tokenize(query)
  if (!tokens.length) {
    return []
  }

  const retail = productsInOrder(
    products.filter(
      (product) => product.handle && retailHandles.includes(product.handle)
    ),
    retailHandles
  )

  const scored: Array<{
    product: RetailSearchProduct
    score: number
    order: number
  }> = []

  retail.forEach((product, order) => {
    const fields = buildSearchFields(product)
    if (!tokens.every((token) => tokenMatches(fields.combined, token))) {
      return
    }

    let score = 0
    for (const token of tokens) {
      if (fields.title.includes(token)) {
        score += 10
      } else if (fields.secondary.includes(token)) {
        score += 5
      } else if (fields.description.includes(token)) {
        score += 2
      } else {
        score += 1
      }
    }

    const normalizedQuery = normalizeText(query)
    if (fields.title.includes(normalizedQuery)) {
      score += 20
    }

    scored.push({ product, score, order })
  })

  return scored
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map((entry) => entry.product)
}

/**
 * Formats a product's calculated price (or lowest variant price with "From ")
 * in the active region's currency.
 */
export function formatSearchPrice(
  product: RetailSearchProduct,
  fallbackCurrencyCode?: string | null
): string | null {
  const amounts = (product.variants ?? [])
    .map((variant) => variant.calculated_price?.calculated_amount)
    .filter((amount): amount is number => typeof amount === "number" && Number.isFinite(amount))

  if (!amounts.length) {
    return null
  }

  const currencyCode =
    product.variants?.find((variant) => variant.calculated_price?.currency_code)
      ?.calculated_price?.currency_code ?? fallbackCurrencyCode

  if (!currencyCode) {
    return null
  }

  const min = Math.min(...amounts)
  const max = Math.max(...amounts)
  const formattedMin = convertToLocale({
    amount: min,
    currency_code: currencyCode,
  })

  return min === max ? formattedMin : `From ${formattedMin}`
}
