import { clx } from "@modules/common/components/ui"

import { getProductPrice } from "@lib/util/get-product-price"
import { isTea, servingsFor } from "@lib/retail-catalog"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"

export default function ProductPrice({
  product,
  variant,
}: {
  product: HttpTypes.StoreProduct
  variant?: HttpTypes.StoreProductVariant
}) {
  const { cheapestPrice, variantPrice } = getProductPrice({
    product,
    variantId: variant?.id,
  })

  const selectedPrice = variant ? variantPrice : cheapestPrice

  if (!selectedPrice) {
    return <div className="block w-32 h-8 bg-paper-deep animate-pulse" />
  }

  const servings = isTea(product) ? servingsFor(product, variant) : null

  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-ink tabular-nums">
      <span
        className={clx("font-mono text-xl small:text-2xl", {
          "text-matcha-dark": selectedPrice.price_type === "sale",
        })}
      >
        {!variant && "From "}
        <span
          data-testid="product-price"
          data-value={selectedPrice.calculated_price_number}
        >
          {selectedPrice.calculated_price}
        </span>
      </span>

      {servings && (
        <span
          className="font-mono text-xs text-ink-muted"
          data-testid="price-per-serving"
        >
          ≈{" "}
          {convertToLocale({
            amount: selectedPrice.calculated_price_number / servings,
            currency_code: selectedPrice.currency_code,
          })}{" "}
          a bowl
        </span>
      )}

      {selectedPrice.price_type === "sale" && (
        <span className="font-mono text-xs">
          <span
            className="line-through text-ink-muted"
            data-testid="original-product-price"
            data-value={selectedPrice.original_price_number}
          >
            {selectedPrice.original_price}
          </span>{" "}
          <span className="text-matcha-dark">
            -{selectedPrice.percentage_diff}%
          </span>
        </span>
      )}
    </div>
  )
}
