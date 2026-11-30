import { isTea, positiveNumber } from "@lib/retail-catalog"
import { getProductPrice } from "@lib/util/get-product-price"
import { HttpTypes } from "@medusajs/types"
import EditorialProductCard from "@modules/products/components/editorial-product-card"
import PreviewPrice from "./price"

export default function ProductPreview({
  product,
  isFeatured = false,
  region: _region,
  priority = false,
  sizes,
  compact = false,
}: {
  product: HttpTypes.StoreProduct
  isFeatured?: boolean
  region: HttpTypes.StoreRegion
  priority?: boolean
  sizes?: string
  compact?: boolean
}) {
  const { cheapestPrice } = getProductPrice({ product })
  const variants = product.variants ?? []
  const tin = variants.find(({ metadata }) => metadata?.format === "tin")
  const sticks = variants.find(({ metadata }) => metadata?.format === "sticks")
  const tinGrams = positiveNumber(tin?.metadata?.net_grams)
  const stickCount = positiveNumber(sticks?.metadata?.servings)
  const formats = [
    tinGrams ? `${tinGrams}g tin` : tin?.title,
    stickCount ? `${stickCount} sticks` : sticks?.title,
  ].filter(Boolean).join(" · ")

  return (
    <EditorialProductCard
      href={`/products/${product.handle}`}
      title={product.title}
      subtitle={product.subtitle}
      thumbnail={product.thumbnail}
      images={product.images}
      isHojicha={product.metadata?.kind === "hojicha"}
      priceNode={cheapestPrice && (
        <span className="inline-flex items-baseline gap-1">
          {variants.length > 1 && (
            <span className="text-[11px] text-ink-muted">From</span>
          )}
          <PreviewPrice price={cheapestPrice} />
        </span>
      )}
      metaRight={isTea(product) ? formats : null}
      priority={priority}
      featured={isFeatured}
      compact={compact}
      sizes={sizes}
    />
  )
}
