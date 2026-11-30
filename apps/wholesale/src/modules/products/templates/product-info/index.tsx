import type { HttpTypes } from "@medusajs/types"
import { useTranslations } from "next-intl"
import Markdown from "react-markdown"

export default function ProductInfo({ product }: { product: HttpTypes.StoreProduct }) {
  const t = useTranslations("Layout")
  const origin = product.metadata?.origin
  const eyebrow = typeof origin === "string" && origin.trim()
    ? origin
    : product.collection?.title || t("wholesale")
  const introduction = product.description?.trim().split(/\r?\n\s*\r?\n/, 1)[0]

  return (
    <div id="product-info" className="flex flex-col gap-3">
      <p className="label-eyebrow">{eyebrow}</p>
      <h1
        className="editorial-heading text-storefront-product"
        data-testid="product-title"
      >
        {product.title}
      </h1>
      {(product.subtitle || introduction) && (
        <div className="max-w-prose text-storefront-body text-ink-muted" data-testid="product-description">
          {product.subtitle ? <p>{product.subtitle}</p> : <Markdown>{introduction}</Markdown>}
        </div>
      )}
    </div>
  )
}
