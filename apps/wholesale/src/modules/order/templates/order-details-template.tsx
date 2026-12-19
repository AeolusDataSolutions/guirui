import { ArrowUturnLeft } from "@medusajs/icons"
import React from "react"

import { HttpTypes } from "@medusajs/types"
import CheckoutTotals from "@/modules/checkout/components/checkout-totals"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import BillingDetails from "@/modules/order/components/billing-details"
import Items from "@/modules/order/components/items"
import OrderDetails from "@/modules/order/components/order-details"
import ParcelTracking from "@/modules/order/components/parcel-tracking"
import PaymentDetails from "@/modules/order/components/payment-details"
import ShippingDetails from "@/modules/order/components/shipping-details"
import { B2BOrder } from "@/types/global"

type OrderDetailsTemplateProps = {
  order: HttpTypes.StoreOrder
}

const OrderDetailsTemplate: React.FC<OrderDetailsTemplateProps> = ({
  order,
}) => {
  return (
    <div
      className="flex w-full flex-col gap-10"
      data-testid="order-details-container"
    >
      <header className="flex flex-col gap-y-6 border-b border-mist pb-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="display text-storefront-section small:text-storefront-display">
            Order details
          </h1>
          <LocalizedClientLink
            href="/account/orders"
            className="inline-flex items-center gap-2 text-storefront-small text-ink-soft transition-colors hover:text-ink"
            data-testid="back-to-overview-button"
          >
            <ArrowUturnLeft className="h-4 w-4" />
            Back to orders
          </LocalizedClientLink>
        </div>
        <OrderDetails order={order} showStatus />
      </header>

      <section
        className="flex flex-col gap-5 border-b border-mist pb-10"
        data-testid="order-summary"
      >
        <h2 className="editorial-heading text-storefront-mobile-heading">
          Order summary
        </h2>
        <Items items={order.items ?? null} order={order} />
        <CheckoutTotals cartOrOrder={order as B2BOrder} />
      </section>

      <ParcelTracking order={order} />
      <ShippingDetails order={order} layout="stacked" showMap />
      <PaymentDetails order={order} />
      <BillingDetails order={order} />
    </div>
  )
}

export default OrderDetailsTemplate
