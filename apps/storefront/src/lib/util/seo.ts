import { brand, fanjingshan, organic } from "@lib/brand"
import { initialVariant, isTea } from "@lib/retail-catalog"
import { getBaseURL } from "@lib/util/env"
import { wholesaleUrl } from "@lib/wholesale-url"
import { HttpTypes } from "@medusajs/types"
import type { Metadata } from "next"

/**
 * Pure SEO helpers: canonical URL building and schema.org JSON-LD builders.
 * Nothing here reads request state, so everything is safe to call from
 * generateMetadata, route handlers (robots, sitemap) and server components.
 */

type JsonLdValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | JsonLdObject
  | readonly JsonLdValue[]

export type JsonLdObject = { readonly [key: string]: JsonLdValue }

export const SUPPORTED_COUNTRIES = ["us", "ca"] as const

/** Site origin without a trailing slash, e.g. https://guiruimatcha.com */
export const getCanonicalBase = (): string => getBaseURL().replace(/\/+$/, "")

/** The default country code used for x-default and fallback canonicals. */
export const getDefaultCountry = (): string =>
  (process.env.NEXT_PUBLIC_DEFAULT_REGION || "us").toLowerCase()

const COUNTRY_CODE_RE = /^[a-z]{2}$/

export const normalizeCountryCode = (countryCode?: string): string => {
  const clean = countryCode?.trim().toLowerCase()
  return clean && COUNTRY_CODE_RE.test(clean) ? clean : getDefaultCountry()
}

/**
 * Canonical URL for a storefront path in a given country (defaults to the
 * default region when omitted).
 *
 *   canonicalUrl()                 -> https://guiruimatcha.com/us
 *   canonicalUrl("/store", "ca")   -> https://guiruimatcha.com/ca/store
 *   canonicalUrl("products/x")     -> https://guiruimatcha.com/us/products/x
 */
export const canonicalUrl = (
  path: string = "",
  countryCode?: string
): string => {
  const trimmed = path.replace(/^\/+|\/+$/g, "")
  const suffix = trimmed ? `/${trimmed}` : ""
  return `${getCanonicalBase()}/${normalizeCountryCode(countryCode)}${suffix}`
}

export const buildAlternates = (
  path: string = "",
  countryCode?: string,
  countries: readonly string[] = SUPPORTED_COUNTRIES
) => {
  const activeCountry = normalizeCountryCode(countryCode)
  const allCountries = Array.from(
    new Set([...countries.map(normalizeCountryCode), activeCountry])
  )

  return {
    canonical: canonicalUrl(path, activeCountry),
    languages: {
      ...Object.fromEntries(
        allCountries.map((code) => [
          `en-${code.toUpperCase()}`,
          canonicalUrl(path, code),
        ])
      ),
      "x-default": canonicalUrl(path, getDefaultCountry()),
    },
  }
}

export const HOME_META_DESCRIPTION = organic.certified
  ? "Certified organic matcha from an independent farm inside Fanjing Mountain, a UNESCO World Heritage Site in Guizhou, China. Hand-picked in small batches."
  : "Rare single-origin matcha from an independent farm inside Fanjing Mountain, a UNESCO World Heritage Site in Guizhou, China. Hand-picked in small batches."

type OpenGraphImage = NonNullable<
  NonNullable<Metadata["openGraph"]>["images"]
>

export type BuildOpenGraphOptions = {
  title: string
  description: string
  path: string
  countryCode?: string
  type?: "website" | "article"
  images?: OpenGraphImage
  publishedTime?: string
  modifiedTime?: string
}

export const buildOpenGraph = ({
  title,
  description,
  path,
  countryCode,
  type = "website",
  images,
  publishedTime,
  modifiedTime,
}: BuildOpenGraphOptions): NonNullable<Metadata["openGraph"]> => ({
  siteName: brand.name,
  type,
  title,
  description,
  url: canonicalUrl(path, countryCode),
  images: images ?? [
    {
      url: "/opengraph-image.jpg",
      width: 1200,
      height: 630,
      alt: brand.name,
    },
  ],
  ...(type === "article" && publishedTime ? { publishedTime } : {}),
  ...(type === "article" && modifiedTime ? { modifiedTime } : {}),
})

export const buildProductMetaDescription = (
  product: Pick<HttpTypes.StoreProduct, "title" | "description" | "metadata">
): string => {
  const raw = product.description?.trim() ?? ""
  if (!raw) {
    return `Single-origin ${product.title} from ${brand.name} on ${fanjingshan.name}, Guizhou, crafted in small batches.`
  }
  if (raw.length < 110) {
    const suffix = isTea(product)
      ? `Grown on ${fanjingshan.name} in Guizhou and milled in small batches.`
      : "Designed for whisking single-origin ceremonial matcha at home."
    const combined = `${raw} ${suffix}`
    if (combined.length <= 160) {
      return combined
    }
  }
  if (raw.length > 160) {
    return `${raw.slice(0, 157).replace(/\s+\S*$/, "")}...`
  }
  return raw
}

export const parseSameAsEnv = (raw?: string): string[] =>
  (raw ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)

export const buildSameAs = (
  candidates: readonly (string | null | undefined)[],
  selfOrigin?: string
): string[] => {
  let excludedOrigin: string | undefined
  if (selfOrigin) {
    try {
      excludedOrigin = new URL(selfOrigin).origin
    } catch {
      excludedOrigin = undefined
    }
  }

  const seen = new Set<string>()
  const result: string[] = []

  for (const candidate of candidates) {
    if (!candidate) continue
    let parsed: URL
    try {
      parsed = new URL(candidate.trim())
    } catch {
      continue
    }
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
      continue
    }
    if (excludedOrigin && parsed.origin === excludedOrigin) {
      continue
    }
    const normalized =
      parsed.pathname === "/" && !parsed.search && !parsed.hash
        ? parsed.origin
        : parsed.href
    if (seen.has(normalized)) continue
    seen.add(normalized)
    result.push(normalized)
  }

  return result
}

/** Serialises JSON-LD for a script tag; "<" is escaped so it cannot close the tag. */
export const serializeJsonLd = (data: JsonLdObject): string =>
  JSON.stringify(data).replace(/</g, "\\u003c")

export const buildOrganizationJsonLd = (): JsonLdObject => {
  const origin = getCanonicalBase()
  const sameAs = buildSameAs(
    [wholesaleUrl(""), ...parseSameAsEnv(process.env.NEXT_PUBLIC_SAME_AS_URLS)],
    origin
  )

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: brand.name,
    legalName: brand.legalName,
    url: origin,
    email: brand.email,
    description: brand.position,
    address: {
      "@type": "PostalAddress",
      addressLocality: "Tongren",
      addressRegion: "Guizhou",
      addressCountry: "CN",
    },
    ...(organic.certified && organic.certifier
      ? {
          hasCertification: {
            "@type": "Certification",
            name: "Organic",
            issuedBy: { "@type": "Organization", name: organic.certifier },
          },
        }
      : {}),
    knowsAbout: [`${fanjingshan.name} matcha`, "Matcha", "Hojicha"],
    ...(sameAs.length > 0 ? { sameAs } : {}),
  }
}

export const buildWebSiteJsonLd = (): JsonLdObject => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: brand.name,
  url: getCanonicalBase(),
})

const IN_STOCK = "https://schema.org/InStock"
const OUT_OF_STOCK = "https://schema.org/OutOfStock"

/** Same stock rule as the add-to-cart button in product-actions. */
const isVariantInStock = (variant: HttpTypes.StoreProductVariant): boolean =>
  !variant.manage_inventory ||
  !!variant.allow_backorder ||
  (variant.inventory_quantity ?? 0) > 0

const buildOffers = (
  variants: readonly HttpTypes.StoreProductVariant[],
  url: string,
  defaultVariantId?: string
): JsonLdObject[] =>
  variants.flatMap((variant) => {
    const price = variant.calculated_price
    const amount = price?.calculated_amount
    const currency = price?.currency_code

    // calculated_amount is already in major currency units (Medusa v2).
    if (amount === null || amount === undefined || !currency) {
      return []
    }

    const offerUrl =
      variants.length > 1 && variant.id && variant.id !== defaultVariantId
        ? `${url}?v_id=${encodeURIComponent(variant.id)}`
        : url

    return [
      {
        "@type": "Offer",
        sku: variant.sku ?? undefined,
        name: variant.title ?? undefined,
        price: amount,
        priceCurrency: currency.toUpperCase(),
        availability: isVariantInStock(variant) ? IN_STOCK : OUT_OF_STOCK,
        url: offerUrl,
      },
    ]
  })

/**
 * schema.org Product with one Offer per priced variant. Fields that are not
 * available are left undefined so they drop out of the serialised JSON.
 */
export const buildProductJsonLd = (
  product: HttpTypes.StoreProduct,
  countryCode?: string
): JsonLdObject => {
  const url = canonicalUrl(
    `/products/${encodeURIComponent(product.handle)}`,
    countryCode
  )
  const variants = product.variants ?? []
  const images = (product.images ?? []).map((image) => image.url)
  const imageList =
    images.length > 0 ? images : product.thumbnail ? [product.thumbnail] : []
  const defaultVariantId = initialVariant(product)?.id
  const offers = buildOffers(variants, url, defaultVariantId)
  const sku = variants.find((variant) => !!variant.sku)?.sku

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description ?? undefined,
    image: imageList.length > 0 ? imageList : undefined,
    sku: sku ?? undefined,
    brand: { "@type": "Brand", name: brand.name },
    countryOfOrigin: "CN",
    url,
    offers: offers.length > 0 ? offers : undefined,
    ...(organic.certified && organic.certifier
      ? {
          hasCertification: {
            "@type": "Certification",
            name: "Organic",
            issuedBy: { "@type": "Organization", name: organic.certifier },
            certificationIdentification: organic.certificateId || undefined,
          },
        }
      : {}),
  }
}
