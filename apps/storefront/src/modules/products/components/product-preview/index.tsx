import { isTea, positiveNumber } from "@lib/retail-catalog"
import { getProductPrice } from "@lib/util/get-product-price"
import { getHoverImage } from "@lib/util/packshot"
import { HttpTypes } from "@medusajs/types"
import EditorialProductCard from "@modules/products/components/editorial-product-card"
import PreviewPrice from "./price"

export default function ProductPreview({
  product,
  region: _region,
  priority = false,
  sizes,
  headingAs = "h3",
}: {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  priority?: boolean
  sizes?: string
  headingAs?: "h2" | "h3"
}) {
  const { cheapestPrice } = getProductPrice({ product })
  const variants = product.variants ?? []
  const tin = variants.find(({ metadata }) => metadata?.format === "tin")
  const refill = variants.find(({ metadata }) => metadata?.format === "refill")
  const sticks = variants.find(({ metadata }) => metadata?.format === "sticks")
  const tinGrams = positiveNumber(tin?.metadata?.net_grams)
  const stickCount = positiveNumber(sticks?.metadata?.servings)
  const formats = isTea(product) ? [
    tinGrams ? `${tinGrams}g tin` : tin?.title,
    refill ? "refill" : null,
    stickCount ? `${stickCount} sticks` : sticks?.title,
  ].filter(Boolean).join(", ") : null
  const meta = [product.subtitle, formats].filter(Boolean).join(" · ")

  return (
    <EditorialProductCard
      href={`/products/${product.handle}`}
      title={product.title}
      meta={meta}
      thumbnail={product.thumbnail}
      images={product.images}
      hoverImage={getHoverImage(product)}
      priceNode={cheapestPrice && (
        <PreviewPrice price={cheapestPrice} from={variants.length > 1} />
      )}
      priority={priority}
      sizes={sizes}
      headingAs={headingAs}
    />
  )
}
