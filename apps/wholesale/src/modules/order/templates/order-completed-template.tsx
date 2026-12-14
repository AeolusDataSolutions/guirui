import CheckoutTotals from "@/modules/checkout/components/checkout-totals"
import Items from "@/modules/order/components/items"
import NextSteps from "@/modules/order/components/next-steps"
import OrderConfirmationHeader from "@/modules/order/components/order-confirmation-header"
import PaymentDetails from "@/modules/order/components/payment-details"
import ShippingDetails from "@/modules/order/components/shipping-details"
import StandingOrderConfirmation from "@/modules/order/components/standing-order-confirmation"
import { B2BOrder } from "@/types/global"

type OrderCompletedTemplateProps = {
  order: B2BOrder
  waitForStandingOrder?: boolean
}

export default async function OrderCompletedTemplate({
  order,
  waitForStandingOrder = false,
}: OrderCompletedTemplateProps) {
  return (
    <div className="min-h-[calc(100vh-120px)] bg-paper py-16 small:py-24">
      <div className="content-container flex h-full w-full max-w-4xl flex-col items-center justify-center gap-y-8">
        <div
          className="flex w-full flex-col gap-10 small:gap-12"
          data-testid="order-complete-container"
        >
          <OrderConfirmationHeader order={order} />
          <StandingOrderConfirmation
            orderId={order.id}
            waitForCreation={waitForStandingOrder}
          />
          <div className="flex flex-col gap-4" data-testid="order-summary">
            <h2 className="editorial-heading text-storefront-mobile-heading small:text-storefront-section">
              Order summary
            </h2>
            <Items items={order.items} order={order} />
            <CheckoutTotals cartOrOrder={order} />
          </div>
          <div
            className="grid grid-cols-1 gap-10 small:grid-cols-2 small:gap-12"
            data-testid="delivery-payment"
          >
            <ShippingDetails order={order} layout="stacked" showMap />
            <PaymentDetails order={order} />
          </div>
          <NextSteps />
        </div>
      </div>
    </div>
  )
}
