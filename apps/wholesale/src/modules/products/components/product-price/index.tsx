import type { CompanyAccess } from "@/lib/util/company-status"
import { priceView } from "@/lib/util/price-visibility"
import type { HttpTypes } from "@medusajs/types"
import WholesalePrice from "../wholesale-price"

export default function ProductPrice({
  product,
  access,
  currencyCode,
}: {
  product: HttpTypes.StoreProduct
  access: CompanyAccess
  currencyCode: string
}) {
  const pricedVariants = (product.variants ?? []).filter(
    (variant) => variant.calculated_price?.original_amount != null
  )

  const cheapest = pricedVariants.reduce<
    HttpTypes.StoreProductVariant | undefined
  >((best, variant) => {
    if (!best) return variant

    const price = (item: HttpTypes.StoreProductVariant) => {
      const view = priceView(access, item)
      return view.kind === "wholesale"
        ? view.price
        : item.calculated_price!.original_amount!
    }

    return price(variant) < price(best) ? variant : best
  }, undefined)

  return (
    <WholesalePrice
      access={access}
      view={priceView(access, cheapest ?? {})}
      currencyCode={currencyCode}
      showAmount={Boolean(cheapest)}
    />
  )
}
