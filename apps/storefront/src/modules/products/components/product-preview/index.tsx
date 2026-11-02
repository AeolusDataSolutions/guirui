import { getProductPrice } from "@lib/util/get-product-price"
import { getGradeMeta, gradeCode } from "@lib/util/grade"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Thumbnail from "../thumbnail"
import PreviewPrice from "./price"

export default async function ProductPreview({
  product,
  isFeatured,
  region: _region,
}: {
  product: HttpTypes.StoreProduct
  isFeatured?: boolean
  region: HttpTypes.StoreRegion
}) {
  const { cheapestPrice } = getProductPrice({ product })
  const meta = getGradeMeta(product)

  return (
    <LocalizedClientLink href={`/products/${product.handle}`} className="group">
      <div data-testid="product-wrapper" className="flex flex-col gap-3">
        <Thumbnail
          thumbnail={product.thumbnail}
          images={product.images}
          size="square"
          isFeatured={isFeatured}
        />
        <div className="flex flex-col gap-1">
          {meta && (
            <span className="label-eyebrow">
              Grade {gradeCode(meta.level)} · {meta.kind}
            </span>
          )}
          <span className="display text-2xl" data-testid="product-title">
            {product.title}
          </span>
          {product.subtitle && (
            <span className="text-xs text-ink-muted">{product.subtitle}</span>
          )}
          {cheapestPrice && (
            <span className="font-mono text-sm mt-1 flex gap-1">
              {(product.variants?.length ?? 0) > 1 && "From"}
              <PreviewPrice price={cheapestPrice} />
            </span>
          )}
        </div>
      </div>
    </LocalizedClientLink>
  )
}
