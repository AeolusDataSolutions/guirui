import { getProductPrice } from "@lib/util/get-product-price"
import {
  USE_LABELS,
  getGradeMeta,
  pricePerServing,
} from "@lib/util/grade"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import EditorialProductCard from "@modules/products/components/editorial-product-card"
import PreviewPrice from "./price"

export default async function ProductPreview({
  product,
  isFeatured = false,
  region: _region,
  priority = false,
  sizes,
}: {
  product: HttpTypes.StoreProduct
  isFeatured?: boolean
  region: HttpTypes.StoreRegion
  priority?: boolean
  sizes?: string
}) {
  const { cheapestPrice } = getProductPrice({ product })
  const meta = getGradeMeta(product)

  const tin =
    product.variants?.find((v) => v.title?.includes("Tin")) ??
    product.variants?.[0]
  const tinPrice = tin?.calculated_price?.calculated_amount
  const tinCurrency = tin?.calculated_price?.currency_code ?? "usd"
  const perServing = meta ? pricePerServing(tin) : null

  const useLabel = meta
    ? meta.use.map((u) => USE_LABELS[u] ?? u).join(" · ")
    : null
  const useLine = meta
    ? meta.kind === "hojicha"
      ? `Hojicha · ${useLabel}`
      : useLabel
    : product.collection?.title ?? null

  const metaRight = meta
    ? perServing
      ? `30g · ≈ ${convertToLocale({
          amount: perServing,
          currency_code: tinCurrency,
        })}/bowl`
      : "30g tin"
    : (product.variants?.length ?? 0) > 1
    ? `${product.variants?.length} options`
    : null

  const priceNode =
    meta && tinPrice !== undefined && tinPrice !== null ? (
      <span data-testid="price">
        {convertToLocale({ amount: tinPrice, currency_code: tinCurrency })}
      </span>
    ) : cheapestPrice ? (
      <span className="inline-flex items-baseline gap-1">
        {(product.variants?.length ?? 0) > 1 && (
          <span className="text-[11px] text-ink-muted">From</span>
        )}
        <PreviewPrice price={cheapestPrice} />
      </span>
    ) : null

  return (
    <EditorialProductCard
      href={`/products/${product.handle}`}
      handle={product.handle}
      title={product.title}
      subtitle={product.subtitle}
      thumbnail={product.thumbnail}
      images={product.images}
      gradeLevel={meta?.level}
      gradeName={meta?.name}
      isHojicha={meta?.kind === "hojicha"}
      useLine={useLine}
      priceNode={priceNode}
      metaRight={metaRight}
      priority={priority}
      featured={isFeatured}
      sizes={sizes}
    />
  )
}
