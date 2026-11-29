import { clx } from "@modules/common/components/ui"
import { VariantPrice } from "types/global"

export default async function PreviewPrice({ price }: { price: VariantPrice }) {
  if (!price) {
    return null
  }

  return (
    <span className="inline-flex items-baseline gap-1.5" data-testid="product-price">
      {price.price_type === "sale" && (
        <span
          className="line-through text-ink-muted text-xs"
          data-testid="original-price"
        >
          {price.original_price}
        </span>
      )}
      <span
        className={clx("text-ink tabular-nums", {
          "text-matcha-dark": price.price_type === "sale",
        })}
        data-testid="price"
      >
        {price.calculated_price}
      </span>
    </span>
  )
}
