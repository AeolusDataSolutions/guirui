import type {
  SubscriptionOrderKind,
  SubscriptionOrderLike,
} from "@lib/util/subscription-types"
import { convertToLocale } from "@lib/util/money"
import { formatRenewalDate } from "@lib/util/subscriptions"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type PastOrdersProps = {
  orders: Array<{ order: SubscriptionOrderLike; kind: SubscriptionOrderKind }>
}

export default function PastOrders({ orders }: PastOrdersProps) {
  return (
    <section className="flex flex-col gap-4" data-testid="subscription-orders">
      <h2 className="text-large-semi">Past orders</h2>
      {orders.length === 0 ? (
        <p className="text-base-regular text-ink-muted">
          No orders yet. Renewal orders appear here after each delivery.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-rule border-y border-rule">
          {orders.map(({ order, kind }) => (
            <li key={order.id}>
              <LocalizedClientLink
                href={`/account/orders/details/${order.id}`}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
                data-testid="subscription-order-link"
              >
                <span className="flex flex-col">
                  <span className="text-base-semi">
                    {order.display_id !== null
                      ? `Order #${order.display_id}`
                      : "Order"}
                  </span>
                  <span className="text-small-regular text-ink-muted">
                    {formatRenewalDate(order.created_at) ?? "Date unavailable"}{" "}
                    · {kind === "first" ? "First order" : "Renewal"}
                  </span>
                </span>
                {order.total !== null && (
                  <span className="text-base-regular">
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
