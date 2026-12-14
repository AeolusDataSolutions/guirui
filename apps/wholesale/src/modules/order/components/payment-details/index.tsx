import { Text } from "@medusajs/ui"
import { useTranslations } from "next-intl"

import { getPaymentInfo } from "@/lib/constants"
import { convertToLocale } from "@/lib/util/money"
import { describeOrderPayment } from "@/lib/util/order-payment"
import LocalDate from "@/modules/common/components/local-date"
import { HttpTypes } from "@medusajs/types"

type PaymentDetailsProps = {
  order: HttpTypes.StoreOrder
}

const PaymentDetails = ({ order }: PaymentDetailsProps) => {
  const t = useTranslations("CheckoutPayment")
  const payment = order.payment_collections?.[0]?.payments?.[0]
  if (!payment) {
    return null
  }

  const provider = getPaymentInfo(payment.provider_id)
  const described = describeOrderPayment(payment)
  const primary =
    described.primary ??
    (provider ? t(provider.title) : null) ??
    "Payment on file"
  const amount = convertToLocale({
    amount: payment.amount,
    currency_code: order.currency_code,
  })

  return (
    <section
      className="border-b border-mist pb-10"
      data-testid="payment-details"
    >
      <h2 className="editorial-heading mb-6 text-storefront-mobile-heading">
        Payment
      </h2>
      <div className="grid grid-cols-1 gap-6 small:grid-cols-2 small:gap-10">
        <div className="flex flex-col gap-1.5">
          <Text className="label-eyebrow mb-0.5">Payment method</Text>
          <div className="flex items-center gap-2.5">
            {provider?.icon && (
              <span className="flex h-7 w-fit items-center border border-mist bg-paper px-2.5">
                {provider.icon}
              </span>
            )}
            <Text
              className="font-sans text-sm font-medium text-ink"
              data-testid="payment-method"
            >
              {primary}
            </Text>
          </div>
          {described.secondary && (
            <Text
              className="font-sans text-sm text-ink-soft"
              data-testid="payment-expiry"
            >
              {described.secondary}
            </Text>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Text className="label-eyebrow mb-0.5">Payment details</Text>
          <Text
            className="font-sans text-sm text-ink"
            data-testid="payment-amount"
          >
            Paid {amount}
            {payment.created_at ? (
              <>
                {" on "}
                <LocalDate value={payment.created_at} />
              </>
            ) : null}
          </Text>
          {order.email && (
            <Text className="font-sans text-sm text-ink-soft">
              PDF invoice sent to {order.email}
            </Text>
          )}
        </div>
      </div>
    </section>
  )
}

export default PaymentDetails
