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
      className="flex flex-col gap-y-8 max-w-3xl w-full"
      data-testid="guest-order-view"
    >
      <header className="bg-paper-light border border-mist p-6 flex flex-col gap-y-2">
        <Eyebrow>Order help</Eyebrow>
        <h1
          className="editorial-heading text-3xl small:text-4xl mt-1"
          data-testid="guest-order-number"
        >
          Order #{order.display_id}
        </h1>
        <p className="font-sans text-sm text-ink-soft">
          Placed {formatOrderDate(order.created_at)}. Status:{" "}
          {order.fulfillment_status.split("_").join(" ")}.
        </p>
        {addressLine ? (
          <p className="font-mono text-xs text-ink-muted mt-1">
            Shipping to {addressLine}
          </p>
        ) : null}
      </header>

      <section className="flex flex-col gap-y-3">
        <Eyebrow>Items</Eyebrow>
        <ul className="bg-paper-light border border-mist flex flex-col divide-y divide-mist px-5">
          {order.items.map((item) => (
            <li
              key={item.id}
              className="flex justify-between gap-x-4 py-3.5 font-sans text-sm text-ink"
            >
              <span>
                <span className="font-serif text-base">{item.product_title}</span>
                {item.variant_title ? (
                  <span className="text-ink-soft">, {item.variant_title}</span>
                ) : (
                  ""
                )}
              </span>
              <span className="font-mono text-xs text-ink-muted tabular-nums shrink-0">
                {item.quantity} x
              </span>
            </li>
          ))}
        </ul>
      </section>

      <FulfillmentTracking fulfillments={order.fulfillments} />

      <div className="bg-paper-light border border-mist p-6 flex flex-col gap-y-8">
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

      <p className="font-sans text-sm text-ink-muted">
        Questions about this order? Write to{" "}
        <a
          className="underline underline-offset-4 text-ink hover:text-matcha transition-colors"
          href={`mailto:${supportEmail}`}
        >
          {supportEmail}
        </a>{" "}
        with your order number.
      </p>
    </div>
  )
}

export default GuestOrderView
