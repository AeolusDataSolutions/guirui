import CheckoutTotals from "@/modules/checkout/components/checkout-totals"
import Divider from "@/modules/common/components/divider"
import Items from "@/modules/order/components/items"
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
    <div className="min-h-[calc(100vh-64px)] py-12 small:py-20">
      <div className="content-container flex h-full w-full max-w-4xl flex-col items-center justify-center gap-y-10">
        <div
          className="flex h-full w-full max-w-4xl flex-col gap-y-8 bg-paper py-6"
          data-testid="order-complete-container"
        >
          <OrderConfirmationHeader order={order} />
          <StandingOrderConfirmation
            orderId={order.id}
            waitForCreation={waitForStandingOrder}
          />
          <section className="flex flex-col gap-y-4">
            <h2 className="font-serif text-storefront-card-lg text-ink">
              Summary
            </h2>
            <Items items={order.items} order={order} />
            <CheckoutTotals cartOrOrder={order} />
          </section>
          <Divider />
          <ShippingDetails order={order} />
          <Divider />
          <PaymentDetails order={order} />
        </div>
      </div>
    </div>
  )
}
