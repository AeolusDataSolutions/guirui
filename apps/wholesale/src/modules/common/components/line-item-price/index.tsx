import type { CompanyAccess } from "@/lib/util/company-status"
import { convertToLocale } from "@/lib/util/money"
import { priceView, type PriceView } from "@/lib/util/price-visibility"
import WholesalePrice from "@/modules/products/components/wholesale-price"
import type { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"

export default function LineItemPrice({
  item,
  access,
  className,
  currencyCode,
}: {
  item: HttpTypes.StoreCartLineItem | HttpTypes.StoreOrderLineItem
  access: CompanyAccess
  className?: string
  currencyCode: string
}) {
  const quantity = item.quantity ?? 1
  const unitPrice = item.unit_price ?? 0
  const lineTotal =
    typeof item.total === "number"
      ? item.total
      : typeof item.subtotal === "number"
        ? item.subtotal
        : unitPrice * quantity

  const view: PriceView =
    access === "approved"
      ? lineTotal === 0 && unitPrice === 0
        ? { kind: "free" }
        : { kind: "wholesale", price: lineTotal }
      : priceView(access, {})

  return (
    <div className={clx("flex flex-col items-end tabular-nums", className)}>
      <WholesalePrice view={view} currencyCode={currencyCode} />
      {access === "approved" && quantity > 1 && unitPrice > 0 && (
        <span className="text-xs text-ink-muted whitespace-nowrap">
          {quantity} ×{" "}
          {convertToLocale({ amount: unitPrice, currency_code: currencyCode })}
        </span>
      )}
    </div>
  )
}
