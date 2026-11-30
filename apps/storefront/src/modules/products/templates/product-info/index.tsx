import { isTea } from "@lib/retail-catalog"
import type { HttpTypes } from "@medusajs/types"
import { Eyebrow } from "@modules/common/components/label"

export default function ProductInfo({ product }: { product: HttpTypes.StoreProduct }) {
  const origin = product.metadata?.origin

  return (
    <div id="product-info" className="flex flex-col gap-3 small:gap-4">
      <Eyebrow>
        {typeof origin === "string"
          ? origin
          : isTea(product) ? "Fanjing Mountain, Guizhou" : "Teaware"}
      </Eyebrow>
      <h1
        className="editorial-heading text-3xl xsmall:text-4xl small:text-5xl"
        data-testid="product-title"
      >
        {product.title}
      </h1>
      {product.description && (
        <p
          className="text-sm small:text-base leading-relaxed text-ink-soft"
          data-testid="product-description"
        >
          {product.description}
        </p>
      )}
    </div>
  )
}
