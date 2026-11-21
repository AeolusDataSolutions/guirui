import { brand, organic } from "@lib/brand"
import { getBaseURL } from "@lib/util/env"
import { HttpTypes } from "@medusajs/types"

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

/** Site origin without a trailing slash, e.g. https://guiruimatcha.com */
export const getCanonicalBase = (): string => getBaseURL().replace(/\/+$/, "")

/** The one country code used in every canonical URL and in the sitemap. */
export const getDefaultCountry = (): string =>
  process.env.NEXT_PUBLIC_DEFAULT_REGION || "us"

/**
 * Canonical URL for a storefront path. Always uses the default country form so
 * /ca/store and /us/store share one canonical.
 *
 *   canonicalUrl()                 -> https://guiruimatcha.com/us
 *   canonicalUrl("/store")         -> https://guiruimatcha.com/us/store
 *   canonicalUrl("products/x")     -> https://guiruimatcha.com/us/products/x
 */
export const canonicalUrl = (path: string = ""): string => {
  const trimmed = path.replace(/^\/+|\/+$/g, "")
  const suffix = trimmed ? `/${trimmed}` : ""
  return `${getCanonicalBase()}/${getDefaultCountry()}${suffix}`
}

/** Serialises JSON-LD for a script tag; "<" is escaped so it cannot close the tag. */
export const serializeJsonLd = (data: JsonLdObject): string =>
  JSON.stringify(data).replace(/</g, "\\u003c")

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
  url: string
): JsonLdObject[] =>
  variants.flatMap((variant) => {
    const price = variant.calculated_price
    const amount = price?.calculated_amount
    const currency = price?.currency_code

    // calculated_amount is already in major currency units (Medusa v2).
    if (amount === null || amount === undefined || !currency) {
      return []
    }

    return [
      {
        "@type": "Offer",
        sku: variant.sku ?? undefined,
        name: variant.title ?? undefined,
        price: amount,
        priceCurrency: currency.toUpperCase(),
        availability: isVariantInStock(variant) ? IN_STOCK : OUT_OF_STOCK,
        url,
      },
    ]
  })

/**
 * schema.org Product with one Offer per priced variant. Fields that are not
 * available are left undefined so they drop out of the serialised JSON.
 */
export const buildProductJsonLd = (
  product: HttpTypes.StoreProduct
): JsonLdObject => {
  const url = canonicalUrl(`/products/${encodeURIComponent(product.handle)}`)
  const variants = product.variants ?? []
  const images = (product.images ?? []).map((image) => image.url)
  const imageList =
    images.length > 0 ? images : product.thumbnail ? [product.thumbnail] : []
  const offers = buildOffers(variants, url)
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
