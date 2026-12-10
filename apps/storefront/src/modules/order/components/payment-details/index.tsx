import { Container, Text } from "@modules/common/components/ui"

import { paymentInfoMap } from "@lib/constants"
import { formatOrderDate } from "@lib/util/order-date"
import { convertToLocale } from "@lib/util/money"
import { describeOrderPayment } from "@lib/util/order-payment"
import { HttpTypes } from "@medusajs/types"

type PaymentDetailsProps = {
  order: HttpTypes.StoreOrder
}

const PaymentDetails = ({ order }: PaymentDetailsProps) => {
  const payment = order.payment_collections?.[0]?.payments?.[0]
  if (!payment) {
    return null
  }

  const provider = paymentInfoMap[payment.provider_id]
  const described = describeOrderPayment(payment)
  const primary = described.primary ?? provider?.title ?? "Payment on file"
  const paidOn = formatOrderDate(payment.created_at)
  const amount = convertToLocale({
    amount: payment.amount,
    currency_code: order.currency_code,
  })

  return (
    <div className="flex flex-col gap-1" data-testid="payment-details">
      <h2 className="editorial-heading mb-5 text-storefront-mobile-heading">Payment</h2>
      <div className="flex items-center gap-2.5">
        {provider?.icon && (
          <Container className="flex h-7 w-fit items-center bg-paper border border-mist px-2.5">
            {provider.icon}
          </Container>
        )}
        <Text className="font-sans text-sm text-ink" data-testid="payment-method">
          {primary}
        </Text>
      </div>
      {described.secondary && (
        <Text className="font-sans text-sm text-ink-soft" data-testid="payment-expiry">
          {described.secondary}
        </Text>
      )}
      <Text className="font-sans text-sm text-ink-soft" data-testid="payment-amount">
        {`Paid ${amount}${paidOn ? ` on ${paidOn}` : ""}`}
      </Text>
    </div>
  )
}

export default PaymentDetails
