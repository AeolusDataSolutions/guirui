import { HttpTypes } from "@medusajs/types"
import { isVariantInStock } from "./inventory"
import { STORE_NAME } from "./site"

const SCHEMA_IN_STOCK = "https://schema.org/InStock"
const SCHEMA_OUT_OF_STOCK = "https://schema.org/OutOfStock"

export const getPricedVariants = (product: HttpTypes.StoreProduct) =>
  (product.variants ?? []).filter(
    (variant) => variant.calculated_price?.original_amount != null
  )

export const buildProductStructuredData = ({
  product,
  region,
  productUrl,
  includeOffers,
}: {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  productUrl: string
  includeOffers: boolean
}) => {
  const currency = region.currency_code.toUpperCase()
  const images = (product.images ?? [])
    .map((image) => image.url)
    .filter(Boolean)
  if (!images.length && product.thumbnail) {
    images.push(product.thumbnail)
  }
  const description = product.description || product.title
  const brand = { "@type": "Brand", name: STORE_NAME }
  const optionTitles = new Map(
    (product.options ?? []).map((option) => [option.id, option.title])
  )

  const buildOffer = (variant: HttpTypes.StoreProductVariant, url: string) => {
    const price = variant.calculated_price!.original_amount!.toFixed(2)
    return {
      "@type": "Offer",
      url,
      sku: variant.sku || undefined,
      price,
      priceCurrency: currency,
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price,
        priceCurrency: currency,
        valueAddedTaxIncluded:
          !!variant.calculated_price?.is_original_price_tax_inclusive,
      },
      availability: isVariantInStock(variant)
        ? SCHEMA_IN_STOCK
        : SCHEMA_OUT_OF_STOCK,
      itemCondition: "https://schema.org/NewCondition",
    }
  }

  const variants = getPricedVariants(product)

  if (variants.length <= 1) {
    return {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.title,
      description,
      image: images,
      brand,
      sku: variants[0]?.sku || undefined,
      url: productUrl,
      offers:
        includeOffers && variants[0]
          ? buildOffer(variants[0], productUrl)
          : undefined,
    }
  }

  return {
    "@context": "https://schema.org",
    "@type": "ProductGroup",
    name: product.title,
    description,
    image: images,
    brand,
    url: productUrl,
    productGroupID: product.id,
    variesBy: (product.options ?? []).map((option) => option.title),
    hasVariant: variants.map((variant) => {
      const variantUrl = `${productUrl}?v_id=${variant.id}`
      return {
        "@type": "Product",
        name: `${product.title} - ${variant.title}`,
        sku: variant.sku || undefined,
        image: variant.images?.[0]?.url || images[0],
        additionalProperty: (variant.options ?? []).map((value) => ({
          "@type": "PropertyValue",
          name: optionTitles.get(value.option_id ?? ""),
          value: value.value,
        })),
        offers: includeOffers ? buildOffer(variant, variantUrl) : undefined,
      }
    }),
  }
}

/** Serializes JSON-LD for a `<script>` tag without allowing `</script>` breakouts. */
export const toJsonLd = (data: unknown) =>
  JSON.stringify(data).replace(/</g, "\\u003c")
