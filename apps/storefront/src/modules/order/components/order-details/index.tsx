import { formatOrderNumber } from "@lib/util/order-number"
import { HttpTypes } from "@medusajs/types"
import { Text } from "@modules/common/components/ui"

type OrderDetailsProps = {
  order: HttpTypes.StoreOrder
  showStatus?: boolean
}

const OrderDetails = ({ order, showStatus }: OrderDetailsProps) => {
  const formatStatus = (str: string) => {
    const formatted = str.split("_").join(" ")

    return formatted.slice(0, 1).toUpperCase() + formatted.slice(1)
  }

  return (
    <div className="flex flex-col gap-y-2 font-sans text-sm text-ink-soft">
      <Text>
        We have sent the order confirmation details to{" "}
        <span
          className="font-medium text-ink"
          data-testid="order-email"
        >
          {order.email}
        </span>
        .
      </Text>
      <Text>
        Order date:{" "}
        <span className="text-ink text-storefront-small" data-testid="order-date">
          {new Date(order.created_at).toDateString()}
        </span>
      </Text>
      <Text className="text-matcha font-medium">
        Order number:{" "}
        <span className="tabular-nums" data-testid="order-id">
          {formatOrderNumber(order)}
        </span>
      </Text>

      {showStatus && (
        <div className="flex flex-wrap items-center gap-3 mt-3 pt-3 border-t border-mist">
          <Text className="label-eyebrow">
            Order status:{" "}
            <span className="text-ink" data-testid="order-status">
              {formatStatus(order.fulfillment_status)}
            </span>
          </Text>
          <Text className="label-eyebrow">
            Payment status:{" "}
            <span
              className="text-ink"
              sata-testid="order-payment-status"
            >
              {formatStatus(order.payment_status)}
            </span>
          </Text>
        </div>
      )}
    </div>
  )
}

export default OrderDetails
