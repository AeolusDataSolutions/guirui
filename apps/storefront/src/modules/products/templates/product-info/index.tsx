import { getGradeMeta, gradeCode, MATCHA_GRADE_COUNT } from "@lib/util/grade"
import type { ReviewSummary } from "@lib/data/reviews"
import { HttpTypes } from "@medusajs/types"
import { Eyebrow } from "@modules/common/components/label"
import RatingSummary from "@modules/reviews/components/rating-summary"

type ProductInfoProps = {
  product: HttpTypes.StoreProduct
  summary?: ReviewSummary
}

const ProductInfo = ({ product, summary }: ProductInfoProps) => {
  const meta = getGradeMeta(product)

  const eyebrow = meta
    ? meta.kind === "matcha"
      ? `Matcha · Grade ${gradeCode(meta.level)} of ${gradeCode(
          MATCHA_GRADE_COUNT
        )}`
      : "Hojicha · Roasted green tea powder"
    : product.collection?.title ?? "Guirui"

  return (
    <div id="product-info" className="flex flex-col gap-3 small:gap-4">
      <Eyebrow>{eyebrow}</Eyebrow>

      <h1
        className="editorial-heading text-3xl xsmall:text-4xl small:text-5xl"
        data-testid="product-title"
      >
        {meta ? (
          <>
            <span className="font-display text-2xl xsmall:text-3xl small:text-4xl tracking-wide text-ink-muted tabular-nums mr-2.5">
              {gradeCode(meta.level)}
            </span>{" "}
            <span>{meta.name || product.title}</span>
          </>
        ) : (
          product.title
        )}
      </h1>

      {summary && <RatingSummary summary={summary} />}

      {meta?.frName && (
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
          {meta.name} / {meta.frName}
        </p>
      )}

      {product.subtitle && (
        <p className="text-sm small:text-base font-medium text-matcha-dark">
          {product.subtitle}
        </p>
      )}

      {product.description && (
        <p
          className="text-sm small:text-base leading-relaxed text-ink-soft whitespace-pre-line"
          data-testid="product-description"
        >
          {product.description}
        </p>
      )}
    </div>
  )
}

export default ProductInfo
