import type { ReviewSummary } from "@lib/data/reviews"
import { isTea } from "@lib/retail-catalog"
import type { HttpTypes } from "@medusajs/types"
import { Eyebrow } from "@modules/common/components/label"
import { clx } from "@modules/common/components/ui"
import RatingSummary from "@modules/reviews/components/rating-summary"

export default function ProductInfo({
  product,
  reviewSummary,
}: {
  product: HttpTypes.StoreProduct
  reviewSummary?: ReviewSummary
}) {
  const origin = product.metadata?.origin
  const isRitualSet = product.handle === "ritual-preparation-set"

  return (
    <div id="product-info" className={clx("flex flex-col", isRitualSet ? "gap-2 small:gap-3" : "gap-3 small:gap-4")}>
      <Eyebrow className={isRitualSet ? "text-xs uppercase tracking-label" : undefined}>
        {isRitualSet && product.subtitle
          ? product.subtitle
          : typeof origin === "string"
            ? origin
            : isTea(product) ? "Fanjing Mountain, Guizhou" : "Teaware"}
      </Eyebrow>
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
