import { isTea } from "@lib/retail-catalog"
import type { HttpTypes } from "@medusajs/types"
import { Eyebrow } from "@modules/common/components/label"

export default function ProductInfo({ product }: { product: HttpTypes.StoreProduct }) {
  const origin = product.metadata?.origin
  const isRitualSet = product.handle === "ritual-preparation-set"

  return (
    <div id="product-info" className="flex flex-col gap-3 small:gap-4">
      <Eyebrow>
        {isRitualSet && product.subtitle
          ? product.subtitle
          : typeof origin === "string"
            ? origin
            : isTea(product) ? "Fanjing Mountain, Guizhou" : "Teaware"}
      </Eyebrow>
      <h1
        className="editorial-heading text-storefront-product"
        data-testid="product-title"
      >
        {product.title}
      </h1>
      {product.description && (
        <p
          className="max-w-prose text-storefront-body text-ink-muted"
          data-testid="product-description"
        >
          {product.description}
        </p>
      )}
    </div>
  )
}
