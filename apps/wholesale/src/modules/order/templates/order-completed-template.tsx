import CheckoutTotals from "@/modules/checkout/components/checkout-totals"
import ScrollToTop from "@/modules/common/components/scroll-to-top"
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
    <div className="min-h-[calc(100vh-120px)] bg-paper py-14 small:py-20">
      <ScrollToTop />
      <div className="content-container flex h-full w-full max-w-4xl flex-col items-center justify-center">
        <div
          className="flex w-full flex-col gap-10"
          data-testid="order-complete-container"
        >
          <OrderConfirmationHeader order={order} />
          <StandingOrderConfirmation
            orderId={order.id}
            waitForCreation={waitForStandingOrder}
          />
          <section
            className="flex flex-col gap-5 border-b border-mist pb-10"
            data-testid="order-summary"
          >
            <h2 className="editorial-heading text-storefront-mobile-heading">
              Order summary
            </h2>
            <Items items={order.items} order={order} />
            <CheckoutTotals cartOrOrder={order} />
          </section>
          <ShippingDetails order={order} layout="stacked" showMap />
          <PaymentDetails order={order} />
          <NextSteps />
        </div>
      </div>
    </div>
  )
}
