"use client"

import { XMark } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import CartTotals from "@modules/common/components/cart-totals"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Help from "@modules/order/components/help"
import Items from "@modules/order/components/items"
import OrderDetails from "@modules/order/components/order-details"
import PaymentDetails from "@modules/order/components/payment-details"
import ShippingDetails from "@modules/order/components/shipping-details"
import FulfillmentTracking, {
  type TrackingFulfillment,
} from "@modules/order/components/fulfillment-tracking"
import StartReturn, {
  type StartReturnItem,
} from "@modules/order/components/start-return"
import { returnableQuantity } from "@modules/order/components/start-return/return-rules"
import ReportProblem from "@modules/order/components/report-problem"
import ReviewLinks, {
  type ReviewLinkItem,
} from "@modules/order/components/review-links"
import React from "react"

type OrderDetailsTemplateProps = {
  order: HttpTypes.StoreOrder
  /** Null until online returns are wired for signed-in customers. */
  returnShippingOptionId?: string | null
  /** Tracking from the post-purchase endpoint. Falls back to the order's fulfillments. */
  fulfillments?: TrackingFulfillment[] | null
}

const reviewLinksFor = (order: HttpTypes.StoreOrder): ReviewLinkItem[] => {
  const seen = new Set<string>()
  const links: ReviewLinkItem[] = []

  for (const item of order.items ?? []) {
    const productId = item.product_id

    if (!productId || seen.has(productId)) continue
    seen.add(productId)

    links.push({
      productId,
      title: item.product_title ?? "this tea",
      href: `/account/orders/details/${order.id}/review/${productId}`,
    })
  }

  return links
}

const OrderDetailsTemplate: React.FC<OrderDetailsTemplateProps> = ({
  order,
  returnShippingOptionId = null,
  fulfillments: trackedFulfillments,
}) => {
  const fulfillments = trackedFulfillments ?? order.fulfillments ?? []
  const shipped = fulfillments.some((f) => f.shipped_at && !f.canceled_at)
  const canReview = fulfillments.some(
    (f) => (f.delivered_at || f.shipped_at) && !f.canceled_at
  )

  const returnItems: StartReturnItem[] = (order.items ?? []).map((item) => ({
    id: item.id,
    title: item.product_title ?? "Item",
    variant: item.variant_title ?? null,
    returnable: returnableQuantity(
      {
        quantity: item.quantity,
        detail: item.detail
          ? {
              fulfilled_quantity: item.detail.fulfilled_quantity,
              return_requested_quantity: item.detail.return_requested_quantity,
            }
          : null,
      },
      shipped
    ),
  }))

  const problemItems = (order.items ?? []).map((item) => ({
    id: item.id,
    title: item.product_title ?? "Item",
    variant: item.variant_title ?? null,
  }))

  return (
    <div
      className="flex flex-col justify-center gap-10"
      data-testid="order-details-container"
    >
      <header className="flex flex-col gap-y-6 border-b border-mist pb-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="display mt-1 text-storefront-section small:text-storefront-display">
            Order details
          </h1>
          <LocalizedClientLink
            href="/account/orders"
            className="inline-flex items-center gap-2 text-storefront-small text-ink-soft transition-colors hover:text-ink"
            data-testid="back-to-overview-button"
          >
            <XMark /> Back to overview
          </LocalizedClientLink>
        </div>
        <OrderDetails order={order} showStatus />
      </header>

      <ReviewLinks enabled={canReview} links={reviewLinksFor(order)} />

      <FulfillmentTracking fulfillments={fulfillments} />

      <section className="flex flex-col gap-5" data-testid="order-summary">
        <h2 className="editorial-heading text-storefront-mobile-heading">
          Order summary
        </h2>
        <Items order={order} />
        <CartTotals totals={order} />
      </section>

      <ShippingDetails order={order} layout="stacked" showMap />
      <PaymentDetails order={order} />

      <div className="flex flex-col gap-8">
        <StartReturn
          mode="account"
          orderId={order.id}
          items={returnItems}
          fulfillments={fulfillments}
          returnShippingOptionId={returnShippingOptionId}
        />
        <ReportProblem orderId={order.id} items={problemItems} />
      </div>
      <Help />
    </div>
  )
}

export default OrderDetailsTemplate
