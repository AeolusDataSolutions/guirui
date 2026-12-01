import type { CompanyAccess } from "@/lib/util/company-status"
import { priceView, type PriceView } from "@/lib/util/price-visibility"
import WholesalePrice from "@/modules/products/components/wholesale-price"
import type { HttpTypes } from "@medusajs/types"

export default function LineItemPrice({
  item,
  access,
  className,
  currencyCode,
}: {
  item: HttpTypes.StoreCartLineItem
  access: CompanyAccess
  className?: string
  currencyCode: string
}) {
  // In the cart, show exactly what an approved buyer will be charged.
  const view: PriceView =
    access === "approved"
      ? item.unit_price === 0
        ? { kind: "free" }
        : { kind: "wholesale", price: item.unit_price }
      : priceView(access, {})

  return (
    <div className={className}>
      <WholesalePrice view={view} currencyCode={currencyCode} />
    </div>
  )
}
