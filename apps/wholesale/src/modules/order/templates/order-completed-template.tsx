import { Heading } from "@medusajs/ui"
import CheckoutTotals from "@/modules/checkout/components/checkout-totals"
import Items from "@/modules/order/components/items"
import OrderDetails from "@/modules/order/components/order-details"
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
    <div className="py-16 small:py-24 min-h-[calc(100vh-64px)]">
      <div className="content-container flex flex-col justify-center items-center gap-y-10 max-w-4xl h-full w-full">
        <div
          className="flex flex-col gap-4 max-w-4xl h-full bg-paper w-full py-10"
          data-testid="order-complete-container"
        >
          <Heading
            level="h1"
            className="mb-4 flex flex-col gap-y-3 text-storefront-mobile-heading small:text-storefront-section"
          >
            <span>Thank you!</span>
            <span>Your order was placed successfully.</span>
          </Heading>
          <StandingOrderConfirmation
            orderId={order.id}
            waitForCreation={waitForStandingOrder}
          />
          <OrderDetails order={order} />
          <Heading level="h2" className="flex flex-row text-storefront-card-lg">
            Summary
          </Heading>
          <Items items={order.items} order={order} />
          <CheckoutTotals cartOrOrder={order} />
          <ShippingDetails order={order} />
          <PaymentDetails order={order} />
        </div>
      </div>
    </div>
  )
}
