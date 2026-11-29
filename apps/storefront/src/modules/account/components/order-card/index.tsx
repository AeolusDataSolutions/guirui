import { useMemo } from "react"

import Thumbnail from "@modules/products/components/thumbnail"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"

type OrderCardProps = {
  order: HttpTypes.StoreOrder
}

const OrderCard = ({ order }: OrderCardProps) => {
  const numberOfLines = useMemo(() => {
    return (
      order.items?.reduce((acc, item) => {
        return acc + item.quantity
      }, 0) ?? 0
    )
  }, [order])

  const numberOfProducts = useMemo(() => {
    return order.items?.length ?? 0
  }, [order])

  return (
    <div
      className="bg-paper-light border border-mist p-5 small:p-6 flex flex-col gap-4"
      data-testid="order-card"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-mist">
        <div className="font-serif text-xl text-ink">
          #<span data-testid="order-display-id">{order.display_id}</span>
        </div>
        <div className="flex items-center divide-x divide-mist font-mono text-xs text-ink-muted tabular-nums">
          <span className="pr-3" data-testid="order-created-at">
            {new Date(order.created_at).toDateString()}
          </span>
          <span className="px-3 text-ink" data-testid="order-amount">
            {convertToLocale({
              amount: order.total,
              currency_code: order.currency_code,
            })}
          </span>
          <span className="pl-3">{`${numberOfLines} ${
            numberOfLines > 1 ? "items" : "item"
          }`}</span>
        </div>
      </div>
      <div className="grid grid-cols-2 small:grid-cols-4 gap-4">
        {order.items?.slice(0, 3).map((i) => {
          return (
            <div
              key={i.id}
              className="flex flex-col gap-y-2"
              data-testid="order-item"
            >
              <div className="border border-mist bg-paper">
                <Thumbnail thumbnail={i.thumbnail} images={[]} size="full" />
              </div>
              <div className="flex items-baseline justify-between gap-2 text-xs text-ink-soft">
                <span
                  className="font-serif text-sm text-ink"
                  data-testid="item-title"
                >
                  {i.title}
                </span>
                <span className="font-mono text-ink-muted shrink-0">
                  x<span data-testid="item-quantity">{i.quantity}</span>
                </span>
              </div>
            </div>
          )
        })}
        {numberOfProducts > 4 && (
          <div className="w-full h-full min-h-[120px] border border-mist bg-paper flex flex-col items-center justify-center font-mono text-xs text-ink-muted">
            <span>+ {numberOfLines - 4}</span>
            <span>more</span>
          </div>
        )}
      </div>
      <div className="flex justify-end pt-2">
        <LocalizedClientLink href={`/account/orders/details/${order.id}`}>
          <button
            type="button"
            className="btn-outline"
            data-testid="order-details-link"
          >
            See details
          </button>
        </LocalizedClientLink>
      </div>
    </div>
  )
}

export default OrderCard
