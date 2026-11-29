"use client"

import { XMark } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Help from "@modules/order/components/help"
import Items from "@modules/order/components/items"
import OrderDetails from "@modules/order/components/order-details"
import OrderSummary from "@modules/order/components/order-summary"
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
    <div className="flex flex-col justify-center gap-y-6">
      <div className="flex flex-wrap gap-3 justify-between items-end pb-5 border-b border-mist">
        <div>
          <Eyebrow>Order</Eyebrow>
          <h1 className="editorial-heading text-3xl small:text-4xl mt-1">
            Order details
          </h1>
        </div>
        <LocalizedClientLink
          href="/account/orders"
          className="inline-flex gap-2 items-center font-mono text-xs uppercase tracking-label text-ink-soft hover:text-ink transition-colors"
          data-testid="back-to-overview-button"
        >
          <XMark /> Back to overview
        </LocalizedClientLink>
      </div>
      <div
        className="flex flex-col gap-8 h-full w-full"
        data-testid="order-details-container"
      >
        <div className="bg-paper-light border border-mist p-5 small:p-6 flex flex-col gap-6">
          <OrderDetails order={order} showStatus />
          <FulfillmentTracking fulfillments={fulfillments} />
        </div>
        <div className="bg-paper-light border border-mist px-5 small:px-6">
          <Items order={order} />
        </div>
        <div className="bg-paper-light border border-mist p-5 small:p-6 flex flex-col gap-6">
          <ShippingDetails order={order} />
          <OrderSummary order={order} />
        </div>
        <div className="bg-paper-light border border-mist p-5 small:p-6 flex flex-col gap-8">
          <StartReturn
            mode="account"
            orderId={order.id}
            items={returnItems}
            fulfillments={fulfillments}
            returnShippingOptionId={returnShippingOptionId}
          />
          <ReportProblem orderId={order.id} items={problemItems} />
          <ReviewLinks enabled={shipped} links={reviewLinksFor(order)} />
        </div>
        <Help />
      </div>
    </div>
  )
}

export default OrderDetailsTemplate
