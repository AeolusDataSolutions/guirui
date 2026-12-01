import type { CompanyAccess } from "@/lib/util/company-status"
import { isOrderable, priceView } from "@/lib/util/price-visibility"
import type { HttpTypes } from "@medusajs/types"
import WholesalePrice from "../wholesale-price"

const wholesaleAmount = (variant: HttpTypes.StoreProductVariant) =>
  variant.calculated_price?.calculated_amount ?? Infinity

export default function ProductPrice({
  product,
  access,
  currencyCode,
}: {
  product: HttpTypes.StoreProduct
  access: CompanyAccess
  currencyCode: string
}) {
  const [cheapest] = (product.variants ?? [])
    .filter(isOrderable)
    .sort((a, b) => wholesaleAmount(a) - wholesaleAmount(b))

  return (
    <WholesalePrice
      view={priceView(access, cheapest ?? {})}
      currencyCode={currencyCode}
    />
  )
}
