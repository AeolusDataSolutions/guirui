import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"

type OrderSummaryProps = {
  order: HttpTypes.StoreOrder
}

const OrderSummary = ({ order }: OrderSummaryProps) => {
  const getAmount = (amount?: number | null) => {
    if (!amount) {
      return
    }

    return convertToLocale({
      amount,
      currency_code: order.currency_code,
    })
  }

  return (
    <div className="pt-2">
      <h2 className="editorial-heading mb-4 text-storefront-mobile-heading">Order summary</h2>
      <div className="font-sans text-sm text-ink-soft">
        <div className="flex items-center justify-between text-ink mb-2">
          <span>Subtotal</span>
          <span className="tabular-nums">
            {getAmount(order.subtotal)}
          </span>
        </div>
        <div className="flex flex-col gap-y-2">
          {order.discount_total > 0 && (
            <div className="flex items-center justify-between">
              <span>Discount</span>
              <span className="tabular-nums text-matcha">
                - {getAmount(order.discount_total)}
              </span>
            </div>
          )}
          {order.gift_card_total > 0 && (
            <div className="flex items-center justify-between">
              <span>Discount</span>
              <span className="tabular-nums text-matcha">
                - {getAmount(order.gift_card_total)}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span>Shipping</span>
            <span className="tabular-nums">
              {getAmount(order.shipping_total)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Taxes</span>
            <span className="tabular-nums">
              {getAmount(order.tax_total)}
            </span>
          </div>
        </div>
        <div className="h-px w-full border-b border-mist my-4" />
        <div className="flex items-baseline justify-between text-ink">
          <span className="font-serif text-lg">Total</span>
          <span className="text-lg font-medium tabular-nums">
            {getAmount(order.total)}
          </span>
        </div>
      </div>
    </div>
  )
}

export default OrderSummary
