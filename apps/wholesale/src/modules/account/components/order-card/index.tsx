import { convertToLocale } from "@/lib/util/money"
import { formatOrderNumber } from "@/lib/util/order-number"
import { resolveProductImage } from "@/lib/util/packshot"
import LocalDate from "@/modules/common/components/local-date"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"
import Image from "next/image"
import { useMemo } from "react"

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

  const extraItems = Math.max(0, (order.items?.length ?? 0) - 3)

  return (
    <div
      className="flex flex-col gap-4 border-b border-mist py-5 small:flex-row small:items-center small:justify-between"
      data-testid="order-card"
    >
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          {order.items?.slice(0, 3).map((i) => (
            <div
              key={i.id}
              className="relative h-12 w-12 shrink-0 overflow-hidden border border-mist bg-paper-deep"
            >
              {i.thumbnail && (
                <Image
                  src={resolveProductImage(i.thumbnail)}
                  alt={i.title}
                  className="h-full w-full object-contain object-center p-1"
                  draggable={false}
                  width={48}
                  height={48}
                />
              )}
            </div>
          ))}
          {extraItems > 0 && (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-mist bg-paper-deep font-sans text-xs text-ink-muted">
              +{extraItems}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <span
            className="font-serif text-lg leading-snug tabular-nums text-matcha"
            data-testid="order-display-id"
          >
            {formatOrderNumber(order)}
          </span>
          <span
            className="font-sans text-xs text-ink-muted"
            data-testid="order-created-at"
          >
            <LocalDate value={order.created_at} />
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-6 small:justify-end">
        <div className="flex flex-col items-start small:items-end tabular-nums">
          <span
            className="font-sans text-sm font-medium text-ink"
            data-testid="order-amount"
          >
            {convertToLocale({
              amount: order.total,
              currency_code: order.currency_code,
            })}
          </span>
          <span className="font-sans text-xs text-ink-muted">
            {`${numberOfLines} ${numberOfLines === 1 ? "item" : "items"}`}
          </span>
        </div>

        <LocalizedClientLink
          href={`/account/orders/details/${order.id}`}
          className="btn-secondary shrink-0"
          data-testid="card-details-link"
        >
          View details
        </LocalizedClientLink>
      </div>
    </div>
  )
}

export default OrderCard
