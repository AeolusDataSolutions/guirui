import type {
  SubscriptionDetail,
  SubscriptionOrderLike,
  SubscriptionSummary,
} from "@lib/util/subscription-types"
import { matchSubscriptionOrders } from "@lib/util/subscriptions"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SubscriptionCard from "./subscription-card"

type SubscriptionListProps = {
  items: Array<{
    summary: SubscriptionSummary
    detail: SubscriptionDetail | null
  }>
  orders: readonly SubscriptionOrderLike[]
}

export default function SubscriptionList({
  items,
  orders,
}: SubscriptionListProps) {
  if (items.length === 0) {
    return (
      <div
        className="flex flex-col items-start gap-4"
        data-testid="no-subscriptions"
      >
        <p className="text-base-regular">
          You do not have a subscription yet. Choose Subscribe on a product page
          to get it on a schedule.
        </p>
        <LocalizedClientLink href="/store" className="btn-ink">
          Shop the range
        </LocalizedClientLink>
      </div>
    )
  }

  return (
    <ul className="flex flex-col gap-4" data-testid="subscription-list">
      {items.map(({ summary, detail }) => (
        <SubscriptionCard
          key={summary.id}
          summary={summary}
          detail={detail}
          latestOrder={
            matchSubscriptionOrders(orders, summary)[0]?.order ?? null
          }
        />
      ))}
    </ul>
  )
}
