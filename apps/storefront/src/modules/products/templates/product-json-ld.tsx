import { brand, organic } from "@lib/brand"
import { HttpTypes } from "@medusajs/types"

/** schema.org Product + Offer data for rich results. */
export default function ProductJsonLd({
  product,
  url,
}: {
  product: HttpTypes.StoreProduct
  url: string
}) {
  const offers = (product.variants ?? [])
    .filter((v) => v.calculated_price?.calculated_amount)
    .map((v) => ({
      "@type": "Offer",
      sku: v.sku ?? undefined,
      name: v.title ?? undefined,
      price: v.calculated_price!.calculated_amount,
      priceCurrency: v.calculated_price!.currency_code?.toUpperCase(),
      availability:
        !v.manage_inventory || v.allow_backorder || (v.inventory_quantity ?? 0) > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      url,
    }))

  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description ?? undefined,
    image: product.images?.map((i) => i.url) ?? [],
    brand: { "@type": "Brand", name: brand.name },
    countryOfOrigin: "CN",
    url,
    offers,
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

  return (
    <script
      type="application/ld+json"
      // JSON.stringify output is safe here; "<" is escaped to avoid closing the tag.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  )
}
