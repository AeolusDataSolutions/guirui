import { HttpTypes } from "@medusajs/types"
import { convertToLocale } from "@/lib/util/money"
import LineItemOptions from "@/modules/common/components/line-item-options"
import QuantityBadge from "@/modules/common/components/quantity-badge"
import Thumbnail from "@/modules/products/components/thumbnail"
import ItemTotalPrice from "./item-total-price"

type ItemProps = {
  item: HttpTypes.StoreOrderLineItem
  order: HttpTypes.StoreOrder
}

const Item = ({ item, order }: ItemProps) => {
  const unitPrice = item.unit_price ?? 0

  return (
    <tr
      className="flex w-full items-center justify-between gap-x-4 border-b border-mist py-4 last:border-b-0"
      data-testid="product-row"
    >
      <td className="flex items-center gap-x-4">
        <div className="relative flex w-16 shrink-0">
          <Thumbnail thumbnail={item.thumbnail} size="square" />
          <QuantityBadge quantity={item.quantity} />
        </div>
        <div className="flex flex-col">
          <span
            className="font-serif text-base leading-snug text-ink"
            data-testid="product-name"
          >
            {item.product_title || item.title}
          </span>
          <LineItemOptions
            variant={item.variant}
            data-testid="product-variant"
          />
        </div>
      </td>

      <td className="flex flex-col items-end text-sm tabular-nums">
        <ItemTotalPrice item={item} currencyCode={order.currency_code} />
        {item.quantity > 1 && unitPrice > 0 && (
          <span className="whitespace-nowrap text-xs text-ink-muted">
            {item.quantity} ×{" "}
            {convertToLocale({
              amount: unitPrice,
              currency_code: order.currency_code,
            })}
          </span>
        )}
      </td>
    </tr>
  )
}

export default Item
