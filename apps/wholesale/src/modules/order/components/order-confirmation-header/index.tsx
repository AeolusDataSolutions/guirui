import { formatOrderNumber } from "@/lib/util/order-number"
import { HttpTypes } from "@medusajs/types"

const OrderConfirmationHeader = ({
  order,
}: {
  order: HttpTypes.StoreOrder
}) => {
  const createdAt = new Date(order.created_at)

  return (
    <header
      className="flex flex-col gap-y-5 border-b border-mist pb-6"
      data-testid="order-confirmation-header"
    >
      <h1 className="font-serif flex flex-col gap-y-1 text-storefront-mobile-heading small:text-storefront-section text-ink">
        <span>Thank you!</span>
        <span>Your order was placed successfully.</span>
      </h1>
      <dl className="grid grid-cols-1 gap-x-8 gap-y-3 font-sans text-sm text-ink-soft xsmall:grid-cols-2 small:grid-cols-[auto_auto_1fr]">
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
            {createdAt.toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </dd>
        </div>
        <div className="flex min-w-0 flex-col gap-1 xsmall:col-span-2 small:col-span-1">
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
}

export default OrderConfirmationHeader
