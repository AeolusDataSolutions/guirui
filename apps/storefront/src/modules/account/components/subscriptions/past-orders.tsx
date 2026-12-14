import type {
  SubscriptionOrderKind,
  SubscriptionOrderLike,
} from "@lib/util/subscription-types"
import { convertToLocale } from "@lib/util/money"
import { formatOrderNumber } from "@lib/util/order-number"
import { formatRenewalDate } from "@lib/util/subscriptions"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type PastOrdersProps = {
  orders: Array<{ order: SubscriptionOrderLike; kind: SubscriptionOrderKind }>
}

export default function PastOrders({ orders }: PastOrdersProps) {
  return (
    <section className="flex flex-col gap-4" data-testid="subscription-orders">
      <h2 className="editorial-heading text-storefront-mobile-heading">Past orders</h2>
      {orders.length === 0 ? (
        <p className="border-t border-mist pt-6 font-sans text-sm text-ink-soft">
          No orders yet. Renewal orders appear here after each delivery.
        </p>
      ) : (
        <ul className="border-y border-mist flex flex-col divide-y divide-mist">
          {orders.map(({ order, kind }) => (
            <li key={order.id}>
              <LocalizedClientLink
                href={`/account/orders/details/${order.id}`}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 hover:bg-paper-deep/35 transition-colors"
                data-testid="subscription-order-link"
              >
                <span className="flex flex-col gap-0.5">
                  <span className="font-serif text-base text-ink">
                    {formatOrderNumber(order)
                      ? `Order ${formatOrderNumber(order)}`
                      : "Order"}
                  </span>
                  <span className="label-eyebrow">
                    {formatRenewalDate(order.created_at) ?? "Date unavailable"}{" "}
                    · {kind === "first" ? "First order" : "Renewal"}
                  </span>
                </span>
                {order.total !== null && (
                  <span className="text-sm text-ink tabular-nums">
                    {convertToLocale({
                      amount: order.total,
                      currency_code: order.currency_code,
                    })}
                  </span>
                )}
              </LocalizedClientLink>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
