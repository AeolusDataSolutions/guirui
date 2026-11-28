import type { CompanyAccess } from "@/lib/util/company-status"
import { priceView } from "@/lib/util/price-visibility"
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
  const msrp =
    item.variant?.calculated_price?.original_amount ??
    (access === "approved" ? item.compare_at_unit_price : undefined)
  const view = priceView(access, {
    calculated_price: {
      calculated_amount: item.unit_price,
      original_amount: msrp,
    },
  })

  return (
    <div className={className}>
      <WholesalePrice
        access={access}
        view={view}
        currencyCode={currencyCode}
        showAmount={msrp != null}
      />
    </div>
  )
}
