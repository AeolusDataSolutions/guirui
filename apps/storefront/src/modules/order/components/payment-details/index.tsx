import { Container, Text } from "@modules/common/components/ui"

import { paymentInfoMap } from "@lib/constants"
import { convertToLocale } from "@lib/util/money"
import { describeOrderPayment } from "@lib/util/order-payment"
import { HttpTypes } from "@medusajs/types"
import LocalDate from "@modules/common/components/local-date"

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
        Paid {amount}
        {payment.created_at ? (
          <>
            {" on "}
            <LocalDate value={payment.created_at} />
          </>
        ) : null}
      </Text>
    </div>
  )
}

export default PaymentDetails
