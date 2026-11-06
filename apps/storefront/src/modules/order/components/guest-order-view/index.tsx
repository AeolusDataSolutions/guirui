import type { OrderLinkView } from "@lib/data/order-help"
import { supportEmail } from "@lib/policies"
import { Eyebrow } from "@modules/common/components/label"
import FulfillmentTracking, { formatOrderDate } from "../fulfillment-tracking"
import ReportProblem from "../report-problem"
import StartReturn, { type StartReturnItem } from "../start-return"
import ReviewLinks, { type ReviewLinkItem } from "../review-links"

type GuestOrderViewProps = {
  token: string
  view: OrderLinkView
}

/**
 * The order page for a guest who opened a signed help link. Shows only what
 * the link needs: items, tracking, a minimal address and the actions. The
 * order id is never sent to the browser, so actions go through the token.
 */
const GuestOrderView = ({ token, view }: GuestOrderViewProps) => {
  const { order } = view
  const reviewTokens = view.review_tokens ?? {}
  const reviewedIds = new Set(order.reviewed_product_ids ?? [])
  const shipped = order.fulfillments.some((f) => f.shipped_at && !f.canceled_at)

  const seen = new Set<string>()
  const reviewLinks: ReviewLinkItem[] = []

  for (const item of order.items) {
    if (!item.product_id || seen.has(item.product_id)) continue
    seen.add(item.product_id)

    const reviewToken = reviewTokens[item.product_id]
    const reviewed = reviewedIds.has(item.product_id)

    if (reviewToken || reviewed) {
      reviewLinks.push({
        productId: item.product_id,
        title: item.product_title,
        href: reviewToken ? `/review/${reviewToken}` : null,
        reviewed,
      })
    }
  }

  const address = order.shipping_address
  const addressLine = address
    ? [
        address.city,
        address.province,
        address.postal_code,
        address.country_code?.toUpperCase(),
      ]
        .filter(Boolean)
        .join(", ")
    : ""

  const problemItems = order.items.map((item) => ({
    id: item.id,
    title: item.product_title,
    variant: item.variant_title,
  }))

  const returnItems: StartReturnItem[] = order.items.map((item) => ({
    id: item.id,
    title: item.product_title,
    variant: item.variant_title,
    returnable: Math.max(0, item.returnable_quantity ?? item.quantity),
  }))

  return (
    <div
      className="flex flex-col gap-y-10 max-w-3xl w-full"
      data-testid="guest-order-view"
    >
      <header className="flex flex-col gap-y-2">
        <Eyebrow>Order help</Eyebrow>
        <h1 className="text-2xl-semi" data-testid="guest-order-number">
          Order #{order.display_id}
        </h1>
        <p className="text-base-regular">
          Placed {formatOrderDate(order.created_at)}. Status:{" "}
          {order.fulfillment_status.split("_").join(" ")}.
        </p>
        {addressLine ? (
          <p className="text-base-regular text-ink-muted">
            Shipping to {addressLine}
          </p>
        ) : null}
      </header>

      <section className="flex flex-col gap-y-3">
        <Eyebrow>Items</Eyebrow>
        <ul className="flex flex-col divide-y divide-ink border-y border-ink">
          {order.items.map((item) => (
            <li
              key={item.id}
              className="flex justify-between gap-x-4 py-3 text-base-regular"
            >
              <span>
                {item.product_title}
                {item.variant_title ? `, ${item.variant_title}` : ""}
              </span>
              <span className="tabular-nums">{item.quantity} x</span>
            </li>
          ))}
        </ul>
      </section>

      <FulfillmentTracking fulfillments={order.fulfillments} />

      <div className="flex flex-col gap-y-10">
        <StartReturn
          mode="guest"
          token={token}
          items={returnItems}
          fulfillments={order.fulfillments}
          returnShippingOptionId={view.return_shipping_option_id ?? null}
        />
        <ReportProblem token={token} items={problemItems} />
        <ReviewLinks enabled={shipped} links={reviewLinks} />
      </div>

      <p className="text-base-regular text-ink-muted">
        Questions about this order? Write to {supportEmail} with your order
        number.
      </p>
    </div>
  )
}

export default GuestOrderView
