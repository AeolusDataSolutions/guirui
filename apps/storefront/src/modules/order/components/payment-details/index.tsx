import { Container, Text } from "@modules/common/components/ui"

import { isStripeLike, paymentInfoMap } from "@lib/constants"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"

type PaymentDetailsProps = {
  order: HttpTypes.StoreOrder
}

const PaymentDetails = ({ order }: PaymentDetailsProps) => {
  const payment = order.payment_collections?.[0].payments?.[0]

  return (
    <div className="border-b border-mist pb-8">
      <h2 className="editorial-heading mb-5 text-storefront-mobile-heading">Payment</h2>
      <div>
        {payment && (
          <div className="grid grid-cols-1 small:grid-cols-3 gap-6 w-full">
            <div className="flex flex-col gap-1">
              <Text className="label-eyebrow mb-1">Payment method</Text>
              <Text
                className="font-sans text-sm text-ink-soft"
                data-testid="payment-method"
              >
                {paymentInfoMap[payment.provider_id].title}
              </Text>
            </div>
            <div className="flex flex-col gap-1 small:col-span-2">
              <Text className="label-eyebrow mb-1">Payment details</Text>
              <div className="flex gap-2.5 font-sans text-sm text-ink-soft items-center">
                <Container className="flex items-center h-7 w-fit px-2.5 bg-paper border border-mist">
                  {paymentInfoMap[payment.provider_id].icon}
                </Container>
                <Text className="text-ink text-storefront-small" data-testid="payment-amount">
                  {isStripeLike(payment.provider_id) && payment.data?.card_last4
                    ? `**** **** **** ${payment.data.card_last4}`
                    : `${convertToLocale({
                        amount: payment.amount,
                        currency_code: order.currency_code,
                      })} paid at ${new Date(
                        payment.created_at ?? ""
                      ).toLocaleString()}`}
                </Text>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default PaymentDetails
