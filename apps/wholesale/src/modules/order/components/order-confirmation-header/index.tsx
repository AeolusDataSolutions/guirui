import { formatOrderNumber } from "@/lib/util/order-number"
import LocalDate from "@/modules/common/components/local-date"
import { HttpTypes } from "@medusajs/types"
import { CheckCircleSolid } from "@medusajs/icons"

const OrderConfirmationHeader = ({
  order,
}: {
  order: HttpTypes.StoreOrder
}) => (
  <header
    className="flex flex-col gap-y-6 border-b border-mist pb-8"
    data-testid="order-confirmation-header"
  >
    <div className="flex flex-col gap-y-3">
      <div className="flex items-center gap-2 font-sans text-xs font-medium uppercase tracking-label text-matcha">
        <CheckCircleSolid className="h-4 w-4 shrink-0 text-matcha" />
        <span>Order confirmed</span>
      </div>
      <h1 className="display flex flex-col gap-y-1 text-storefront-section small:text-storefront-display">
        <span>Thank you!</span>
        <span>Your order was placed successfully.</span>
      </h1>
    </div>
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
  </header>
)

export default OrderConfirmationHeader
