import { getGradeMeta, gradeCode, MATCHA_GRADE_COUNT } from "@lib/util/grade"
import { HttpTypes } from "@medusajs/types"
import { Eyebrow } from "@modules/common/components/label"
import type { ReviewSummary } from "@lib/data/reviews"
import RatingSummary from "@modules/reviews/components/rating-summary"

type ProductInfoProps = {
  product: HttpTypes.StoreProduct
  summary?: ReviewSummary
}

const ProductInfo = ({ product, summary }: ProductInfoProps) => {
  const meta = getGradeMeta(product)

  const eyebrow = meta
    ? meta.kind === "matcha"
      ? `Matcha · Grade ${gradeCode(meta.level)} of ${gradeCode(MATCHA_GRADE_COUNT)}`
      : "Hojicha · Roasted green tea powder"
    : product.collection?.title ?? "Guirui"

  return (
    <div id="product-info" className="flex flex-col gap-4">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h1 className="display text-5xl small:text-6xl" data-testid="product-title">
        {product.title}
      </h1>
      {summary && <RatingSummary summary={summary} />}
      {meta?.frName && (
        <p className="font-mono text-xs uppercase tracking-label text-ink-muted -mt-2">
          {meta.name} / {meta.frName}
        </p>
      )}
      {product.subtitle && (
        <p className="font-mono text-sm uppercase tracking-label text-matcha-dark">
          {product.subtitle}
        </p>
      )}
      <p
        className="text-base leading-relaxed text-ink-soft whitespace-pre-line"
        data-testid="product-description"
      >
        {product.description}
      </p>
    </div>
  )
}

export default ProductInfo
