import type { ReviewSummary } from "@lib/data/reviews"
import type { HttpTypes } from "@medusajs/types"
import { clx } from "@modules/common/components/ui"
import RatingSummary from "@modules/reviews/components/rating-summary"

const RITUAL_SET_DESCRIPTION =
  "Our ceramics are unique and handmade by local craftsmen."

export default function ProductInfo({
  product,
  reviewSummary,
}: {
  product: HttpTypes.StoreProduct
  reviewSummary?: ReviewSummary
}) {
  const isRitualSet = product.handle === "ritual-preparation-set"
  const description = isRitualSet ? RITUAL_SET_DESCRIPTION : product.description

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
      {isRitualSet && reviewSummary && (
        <RatingSummary summary={reviewSummary} className="self-center small:self-start" />
      )}
      {description && (
        <p
          className={clx(
            "max-w-prose text-storefront-body text-ink-muted",
            isRitualSet && "mt-3 small:mt-4"
          )}
          data-testid="product-description"
        >
          {description}
        </p>
      )}
    </div>
  )
}
