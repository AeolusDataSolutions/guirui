import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import { Badge, Container, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import {
  useOrderSubscriptions,
  type AdminOrderSubscription,
} from "../hooks/api/order-subscriptions"

const STATUS_COLOR = {
  active: "green",
  paused: "orange",
  past_due: "red",
  cancelled: "grey",
} as const

const statusColor = (status: string | null) =>
  status ? (STATUS_COLOR as Record<string, "green" | "orange" | "red" | "grey">)[status] ?? "grey" : "grey"

const cadence = (subscription: AdminOrderSubscription): string => {
  const { frequency_value: value, frequency_interval: interval } = subscription
  if (!value || !interval) return "No cadence"
  return `Every ${value} ${interval}${value === 1 ? "" : "s"}`
}

const day = (value: string | null): string =>
  value
    ? new Date(value).toLocaleDateString("en-US", {
        timeZone: "UTC",
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "Not scheduled"

const SubscriptionRow = ({ subscription }: { subscription: AdminOrderSubscription }) => (
  <div className="flex flex-col gap-y-1 border-t border-ui-border-base pt-2 first:border-t-0 first:pt-0">
    <div className="flex items-center justify-between gap-x-2">
      <Text size="small" leading="compact" weight="plus">
        {subscription.reference ?? subscription.id}
      </Text>
      <Badge size="2xsmall" color={statusColor(subscription.status)}>
        {subscription.status ?? "unknown"}
      </Badge>
    </div>
    <Text size="small" leading="compact">
      {[subscription.product_title, subscription.variant_title].filter(Boolean).join(" / ") ||
        "Unknown product"}
    </Text>
    <Text size="small" leading="compact" className="text-ui-fg-subtle">
      {cadence(subscription)}. Next renewal {day(subscription.next_renewal_at)}.
    </Text>
    <Text size="small" leading="compact">
      <Link to={`/subscriptions/${subscription.id}`} className="underline">
        Open subscription
      </Link>
    </Text>
  </div>
)

/** Lists every subscription an order started. The add-on covers single-subscription orders. */
const OrderSubscriptionsWidget = ({ data: order }: DetailWidgetProps<HttpTypes.AdminOrder>) => {
  const { data, isLoading } = useOrderSubscriptions(order.id)
  const subscriptions = data?.subscriptions ?? []
  if (isLoading || subscriptions.length < 2) {
    return null
  }
  return (
    <Container className="flex flex-col gap-y-3 px-6 py-4">
      <Text size="small" leading="compact" weight="plus">
        Subscriptions started by this order
      </Text>
      {subscriptions.map((subscription) => (
        <SubscriptionRow key={subscription.id} subscription={subscription} />
      ))}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details.after",
})

export default OrderSubscriptionsWidget
