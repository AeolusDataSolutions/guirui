import { formatOrderNumber } from "@/lib/util/order-number"
import LocalDate from "@/modules/common/components/local-date"
import { HttpTypes } from "@medusajs/types"

type OrderDetailsProps = {
  order: HttpTypes.StoreOrder
  showStatus?: boolean
}

const formatStatus = (str?: string | null) => {
  if (!str) return null
  const formatted = str.split("_").join(" ")
  return formatted.slice(0, 1).toUpperCase() + formatted.slice(1)
}

const OrderDetails = ({ order, showStatus }: OrderDetailsProps) => {
  const fulfillmentStatus = formatStatus(order.fulfillment_status)
  const paymentStatus = formatStatus(order.payment_status)

  return (
    <div className="flex flex-col gap-y-5" data-testid="order-details-meta">
      <dl className="grid grid-cols-1 gap-x-8 gap-y-4 font-sans text-sm text-ink-soft xsmall:grid-cols-3">
        <div className="flex flex-col gap-1">
          <dt className="label-eyebrow">Order number</dt>
          <dd
            className="font-medium tabular-nums text-matcha"
            data-testid="order-id"
          >
            {formatOrderNumber(order)}
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="label-eyebrow">Order date</dt>
          <dd className="text-ink" data-testid="order-date">
            <LocalDate value={order.created_at} />
          </dd>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <dt className="label-eyebrow">Confirmation sent to</dt>
          <dd
            className="break-words font-medium text-ink"
            data-testid="order-email"
          >
            {order.email}
          </dd>
        </div>
      </dl>

      {showStatus && (fulfillmentStatus || paymentStatus) && (
        <dl className="grid grid-cols-1 gap-x-8 gap-y-3 border-t border-mist pt-4 font-sans text-sm xsmall:grid-cols-3">
          {fulfillmentStatus && (
            <div className="flex flex-col gap-1">
              <dt className="label-eyebrow">Order status</dt>
              <dd className="text-ink" data-testid="order-status">
                {fulfillmentStatus}
              </dd>
            </div>
          )}
          {paymentStatus && (
            <div className="flex flex-col gap-1">
              <dt className="label-eyebrow">Payment status</dt>
              <dd className="text-ink" data-testid="order-payment-status">
                {paymentStatus}
              </dd>
            </div>
          )}
        </dl>
      )}
    </div>
  )
}

export default OrderDetails
