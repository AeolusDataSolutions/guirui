import { brand, organic } from "@lib/brand"
import { HttpTypes } from "@medusajs/types"
import type { ReviewSummary, StoreReview } from "@lib/data/reviews"

const MAX_REVIEWS_IN_SCHEMA = 5

/** schema.org Product + Offer data for rich results. */
export default function ProductJsonLd({
  product,
  url,
  summary,
  reviews = [],
}: {
  product: HttpTypes.StoreProduct
  url: string
  summary?: ReviewSummary
  reviews?: StoreReview[]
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
    ...reviewSchema(summary, reviews),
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

/** AggregateRating and up to five approved Reviews. Empty when there are none. */
function reviewSchema(
  summary: ReviewSummary | undefined,
  reviews: StoreReview[]
): Record<string, unknown> {
  if (!summary || summary.count < 1 || summary.average === null) {
    return {}
  }

  const schema: Record<string, unknown> = {
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: summary.average,
      reviewCount: summary.count,
      bestRating: 5,
      worstRating: 1,
    },
  }

  if (reviews.length > 0) {
    schema.review = reviews.slice(0, MAX_REVIEWS_IN_SCHEMA).map((review) => ({
      "@type": "Review",
      author: { "@type": "Person", name: review.display_name },
      datePublished: review.created_at,
      reviewRating: {
        "@type": "Rating",
        ratingValue: review.rating,
        bestRating: 5,
      },
      ...(review.title ? { name: review.title } : {}),
      ...(review.body ? { reviewBody: review.body } : {}),
    }))
  }

  return schema
}
