import {
  buildProductJsonLd,
  serializeJsonLd,
  type JsonLdObject,
} from "@lib/util/seo"
import { HttpTypes } from "@medusajs/types"
import type { ReviewSummary, StoreReview } from "@lib/data/reviews"

const MAX_REVIEWS_IN_SCHEMA = 5

/** schema.org Product + Offer data for rich results. */
export default function ProductJsonLd({
  product,
  countryCode,
  summary,
  reviews = [],
}: {
  product: HttpTypes.StoreProduct
  countryCode?: string
  summary?: ReviewSummary
  reviews?: StoreReview[]
}) {
  return (
    <script
      type="application/ld+json"
      // serializeJsonLd escapes "<" so the payload cannot close the tag.
      dangerouslySetInnerHTML={{
        __html: serializeJsonLd({
          ...buildProductJsonLd(product, countryCode),
          ...reviewSchema(summary, reviews),
        }),
      }}
    />
  )
}

/** AggregateRating and up to five approved Reviews. Empty when there are none. */
function reviewSchema(
  summary: ReviewSummary | undefined,
  reviews: StoreReview[]
): JsonLdObject {
  if (!summary || summary.count < 1 || summary.average === null) {
    return {}
  }

  return {
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: summary.average,
      reviewCount: summary.count,
      bestRating: 5,
      worstRating: 1,
    },
    ...(reviews.length > 0
      ? {
          review: reviews.slice(0, MAX_REVIEWS_IN_SCHEMA).map((review) => ({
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
          })),
        }
      : {}),
  }
}
