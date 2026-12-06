import type { ReviewSummary } from "@lib/data/reviews"
import type { HttpTypes } from "@medusajs/types"
import { clx } from "@modules/common/components/ui"
import RatingSummary from "@modules/reviews/components/rating-summary"

export default function ProductInfo({
  product,
  reviewSummary,
}: {
  product: HttpTypes.StoreProduct
  reviewSummary?: ReviewSummary
}) {
  const isRitualSet = product.handle === "ritual-preparation-set"

  return (
    <div id="product-info" className={clx("flex flex-col", isRitualSet ? "gap-2 small:gap-3" : "gap-3 small:gap-4")}>
      <h1
        className={clx(
          "editorial-heading",
          isRitualSet ? "text-balance text-storefront-product medium:text-storefront-section" : "text-storefront-product"
        )}
        data-testid="product-title"
      >
        {product.title}
      </h1>
      {isRitualSet && product.subtitle && (
        <p className="text-storefront-body text-ink-soft">{product.subtitle}</p>
      )}
      {isRitualSet && reviewSummary && (
        <RatingSummary summary={reviewSummary} className="self-center small:self-start" />
      )}
      {product.description && (
        <p
          className={clx(
            "max-w-prose text-storefront-body text-ink-muted",
            isRitualSet && "mt-3 small:mt-4"
          )}
          data-testid="product-description"
        >
          {product.description}
        </p>
      )}
    </div>
  )
}
