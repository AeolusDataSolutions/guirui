import { brand, fanjingshan } from "@lib/brand"
import {
  initialVariant,
  isTea,
  productsInOrder,
  refillCartridgeImage,
  refillForTea,
  retailHandles,
} from "@lib/retail-catalog"
import { getCanonicalBase, normalizeCountryCode } from "@lib/util/seo"
import type { HttpTypes } from "@medusajs/types"

export const RETAIL_STANDARD_SHIPPING = { usd: 5, cad: 7 } as const
export const RETAIL_FREE_SHIPPING_THRESHOLD = { usd: 60, cad: 80 } as const

const TEA_GOOGLE_CATEGORY =
  "Food, Beverages & Tobacco > Beverages > Tea & Infusions"
const TEAWARE_GOOGLE_CATEGORY =
  "Home & Garden > Kitchen & Dining > Tableware > Coffee & Tea Serving Sets"

const GTIN_LENGTHS = new Set([8, 12, 13, 14])
const MAX_ADDITIONAL_IMAGES = 9
const MAX_DESCRIPTION_LENGTH = 5000

export type MerchantFeedScope = "pilot" | "all"

export type MerchantFeedShipping = {
  country: string
  service: string
  price: string
}

export type MerchantFeedItem = {
  id: string
  itemGroupId?: string
  title: string
  description: string
  link: string
  imageLink: string
  additionalImageLinks: string[]
  availability: "in_stock" | "out_of_stock"
  price: string
  brand: string
  condition: "new"
  gtin?: string
  mpn?: string
  identifierExists: boolean
  googleProductCategory: string
  productType: string
  shippingWeight?: string
  shipping?: MerchantFeedShipping
}

export const parseFeedScope = (raw?: string | null): MerchantFeedScope =>
  raw?.trim().toLowerCase() === "all" ? "all" : "pilot"

const isVariantInStock = (variant: HttpTypes.StoreProductVariant): boolean =>
  !variant.manage_inventory ||
  !!variant.allow_backorder ||
  (variant.inventory_quantity ?? 0) > 0

const resolveAbsoluteUrl = (
  raw: string | null | undefined,
  baseUrl: string
): string | null => {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null

  const cleanBase = baseUrl.replace(/\/+$/, "")
  if (trimmed.startsWith("/")) {
    return `${cleanBase}${trimmed}`
  }

  try {
    const parsed = new URL(trimmed)
    if (
      parsed.protocol === "https:" ||
      (parsed.protocol === "http:" && parsed.hostname === "localhost")
    ) {
      return parsed.href
    }
  } catch {
    return null
  }

  return null
}

const extractGtin = (
  variant: HttpTypes.StoreProductVariant
): string | undefined => {
  const record = variant as unknown as Record<string, unknown>
  for (const key of ["barcode", "upc", "ean"] as const) {
    const raw = record[key]
    if (typeof raw !== "string") continue
    const digits = raw.replace(/\D/g, "")
    if (GTIN_LENGTHS.has(digits.length)) {
      return digits
    }
  }
  return undefined
}

const buildItemTitle = (
  product: HttpTypes.StoreProduct,
  variant: HttpTypes.StoreProductVariant,
  isDefaultSingle: boolean
): string => {
  const format = variant.metadata?.format
  if (format === "refill") {
    return `${product.title} Refill — 30 g Sealed Refill Cartridge`
  }

  const variantTitle = variant.title?.trim()
  if (
    isDefaultSingle ||
    !variantTitle ||
    /^default(?:\s+variant)?$/i.test(variantTitle)
  ) {
    return product.title
  }

  return `${product.title} — ${variantTitle}`
}

const buildItemLink = ({
  product,
  variant,
  defaultVariantId,
  countryCode,
  baseUrl,
}: {
  product: HttpTypes.StoreProduct
  variant: HttpTypes.StoreProductVariant
  defaultVariantId?: string
  countryCode: string
  baseUrl: string
}): string => {
  const cleanBase = baseUrl.replace(/\/+$/, "")
  const country = normalizeCountryCode(countryCode)
  const format = variant.metadata?.format
  const refillHandle =
    format === "refill" ? refillForTea[product.handle] : undefined

  if (refillHandle) {
    return `${cleanBase}/${country}/products/${encodeURIComponent(refillHandle)}`
  }

  const baseProductUrl = `${cleanBase}/${country}/products/${encodeURIComponent(product.handle)}`
  if (
    (product.variants?.length ?? 0) > 1 &&
    variant.id &&
    variant.id !== defaultVariantId
  ) {
    return `${baseProductUrl}?v_id=${encodeURIComponent(variant.id)}`
  }

  return baseProductUrl
}

const buildItemDescription = (
  product: HttpTypes.StoreProduct,
  variant: HttpTypes.StoreProductVariant
): string => {
  const parts: string[] = []
  const baseDesc = product.description?.trim()
  if (baseDesc) {
    parts.push(baseDesc)
  }

  const packaging = variant.metadata?.packaging
  if (
    typeof packaging === "string" &&
    packaging.trim() &&
    !baseDesc?.includes(packaging.trim())
  ) {
    parts.push(packaging.trim())
  }

  if (isTea(product) && !baseDesc?.includes(fanjingshan.name)) {
    parts.push(`Grown on ${fanjingshan.name}, ${fanjingshan.province}.`)
  }

  const combined = parts.join(" ").trim() || product.title
  return combined.slice(0, MAX_DESCRIPTION_LENGTH)
}

const resolveItemImages = (
  product: HttpTypes.StoreProduct,
  variant: HttpTypes.StoreProductVariant,
  baseUrl: string
): { imageLink: string; additionalImageLinks: string[] } | null => {
  const isRefill = variant.metadata?.format === "refill"
  const rawCandidates = isRefill
    ? [refillCartridgeImage]
    : [
        variant.thumbnail,
        ...(variant.images ?? []).map((img) => img.url),
        product.thumbnail,
        ...(product.images ?? []).map((img) => img.url),
      ]

  const resolved: string[] = []
  const seen = new Set<string>()
  for (const candidate of rawCandidates) {
    const abs = resolveAbsoluteUrl(candidate, baseUrl)
    if (!abs || seen.has(abs)) continue
    seen.add(abs)
    resolved.push(abs)
  }

  if (resolved.length === 0) {
    return null
  }

  return {
    imageLink: resolved[0],
    additionalImageLinks: resolved.slice(1, 1 + MAX_ADDITIONAL_IMAGES),
  }
}

const buildShipping = (
  amount: number,
  currencyCode: string,
  countryCode: string
): MerchantFeedShipping | undefined => {
  const lower = currencyCode.toLowerCase()
  if (lower !== "usd" && lower !== "cad") {
    return undefined
  }
  const threshold = RETAIL_FREE_SHIPPING_THRESHOLD[lower]
  const rate = RETAIL_STANDARD_SHIPPING[lower]
  const shippingAmount = amount >= threshold ? 0 : rate

  return {
    country: normalizeCountryCode(countryCode).toUpperCase(),
    service: "Standard Shipping",
    price: `${shippingAmount.toFixed(2)} ${lower.toUpperCase()}`,
  }
}

export function buildMerchantFeedItems({
  products,
  countryCode,
  baseUrl = getCanonicalBase(),
  scope = "pilot",
}: {
  products: HttpTypes.StoreProduct[]
  countryCode: string
  baseUrl?: string
  scope?: MerchantFeedScope
}): MerchantFeedItem[] {
  const ordered = productsInOrder(products, retailHandles)
  const items: MerchantFeedItem[] = []

  for (const product of ordered) {
    const allVariants = product.variants ?? []
    const defaultVariant = initialVariant(product)
    const variants =
      scope === "pilot"
        ? defaultVariant
          ? [defaultVariant]
          : []
        : allVariants

    const tea = isTea(product)
    const isMultiVariant = allVariants.length > 1
    const productType = tea
      ? product.metadata?.kind === "hojicha"
        ? "Tea > Hojicha"
        : "Tea > Matcha"
      : "Teaware > Matcha Preparation Sets"

    for (const variant of variants) {
      const price = variant.calculated_price
      const amount = price?.calculated_amount
      const currency = price?.currency_code
      if (amount === null || amount === undefined || !currency) {
        continue
      }

      const images = resolveItemImages(product, variant, baseUrl)
      if (!images) {
        continue
      }

      const sku = variant.sku?.trim()
      const id = sku || variant.id
      if (!id) {
        continue
      }

      const gtin = extractGtin(variant)
      const weight =
        typeof variant.weight === "number" &&
        Number.isFinite(variant.weight) &&
        variant.weight > 0
          ? `${variant.weight} g`
          : undefined

      items.push({
        id,
        ...(isMultiVariant ? { itemGroupId: product.handle } : {}),
        title: buildItemTitle(product, variant, !isMultiVariant),
        description: buildItemDescription(product, variant),
        link: buildItemLink({
          product,
          variant,
          defaultVariantId: defaultVariant?.id,
          countryCode,
          baseUrl,
        }),
        imageLink: images.imageLink,
        additionalImageLinks: images.additionalImageLinks,
        availability: isVariantInStock(variant) ? "in_stock" : "out_of_stock",
        price: `${Number(amount).toFixed(2)} ${currency.toUpperCase()}`,
        brand: brand.name,
        condition: "new",
        ...(gtin ? { gtin } : {}),
        ...(sku ? { mpn: sku } : {}),
        identifierExists: Boolean(gtin),
        googleProductCategory: tea
          ? TEA_GOOGLE_CATEGORY
          : TEAWARE_GOOGLE_CATEGORY,
        productType,
        ...(weight ? { shippingWeight: weight } : {}),
        shipping: buildShipping(Number(amount), currency, countryCode),
      })
    }
  }

  return items
}

export const escapeXml = (value: string): string =>
  value
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")

const tag = (name: string, value: string): string =>
  `      <${name}>${escapeXml(value)}</${name}>`

export function renderMerchantFeedXml({
  items,
  countryCode,
  baseUrl = getCanonicalBase(),
  scope = "pilot",
}: {
  items: readonly MerchantFeedItem[]
  countryCode: string
  baseUrl?: string
  scope?: MerchantFeedScope
}): string {
  const cleanBase = baseUrl.replace(/\/+$/, "")
  const country = normalizeCountryCode(countryCode)
  const channelLink = `${cleanBase}/${country}`
  const channelTitle = `${brand.name} (${country.toUpperCase()} — ${scope})`

  const renderedItems = items.map((item) => {
    const lines = [
      "    <item>",
      tag("g:id", item.id),
      ...(item.itemGroupId ? [tag("g:item_group_id", item.itemGroupId)] : []),
      tag("g:title", item.title),
      tag("g:description", item.description),
      tag("g:link", item.link),
      tag("g:image_link", item.imageLink),
      ...item.additionalImageLinks.map((url) =>
        tag("g:additional_image_link", url)
      ),
      tag("g:availability", item.availability),
      tag("g:price", item.price),
      tag("g:brand", item.brand),
      tag("g:condition", item.condition),
      ...(item.gtin ? [tag("g:gtin", item.gtin)] : []),
      ...(item.mpn ? [tag("g:mpn", item.mpn)] : []),
      tag("g:identifier_exists", item.identifierExists ? "true" : "false"),
      tag("g:google_product_category", item.googleProductCategory),
      tag("g:product_type", item.productType),
      ...(item.shippingWeight
        ? [tag("g:shipping_weight", item.shippingWeight)]
        : []),
      ...(item.shipping
        ? [
            "      <g:shipping>",
            `        <g:country>${escapeXml(item.shipping.country)}</g:country>`,
            `        <g:service>${escapeXml(item.shipping.service)}</g:service>`,
            `        <g:price>${escapeXml(item.shipping.price)}</g:price>`,
            "      </g:shipping>",
          ]
        : []),
      "    </item>",
    ]
    return lines.join("\n")
  })

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    "  <channel>",
    `    <title>${escapeXml(channelTitle)}</title>`,
    `    <link>${escapeXml(channelLink)}</link>`,
    `    <description>${escapeXml(brand.position)}</description>`,
    ...renderedItems,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n")
}
