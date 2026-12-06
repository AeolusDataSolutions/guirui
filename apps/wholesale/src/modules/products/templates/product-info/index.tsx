import type { HttpTypes } from "@medusajs/types"

export default function ProductInfo({ product }: { product: HttpTypes.StoreProduct }) {
  return (
    <div id="product-info" className="flex flex-col gap-3">
      <h1
        className="editorial-heading text-storefront-product"
        data-testid="product-title"
      >
        {product.title}
      </h1>
      {product.subtitle && (
        <div className="max-w-prose text-storefront-body text-ink-muted" data-testid="product-description">
          <p>{product.subtitle}</p>
        </div>
      )}
    </div>
  )
}
