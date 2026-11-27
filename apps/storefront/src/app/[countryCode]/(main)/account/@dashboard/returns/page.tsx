import type { Metadata } from "next"
import { listOrders } from "@lib/data/orders"
import {
  policyPaths,
  returnsPolicy,
  supportEmail,
  supportPromise,
} from "@lib/policies"
import Divider from "@modules/common/components/divider"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { formatOrderDate } from "@modules/order/components/fulfillment-tracking"

export const metadata: Metadata = {
  title: "Returns & help",
  description: "Returns, problems with an order and how to reach us.",
}

export default async function ReturnsPage() {
  const orders = await listOrders(5).catch(() => [])

  return (
    <div className="w-full flex flex-col gap-y-10" data-testid="returns-page">
      <div className="pb-6 border-b border-mist flex flex-col gap-y-3">
        <Eyebrow>Returns & help</Eyebrow>
        <h1 className="editorial-heading text-3xl small:text-4xl">
          {returnsPolicy.name}
        </h1>
        <p className="font-sans text-sm leading-relaxed text-ink-soft max-w-2xl">
          {returnsPolicy.intro}
        </p>
        <p className="font-sans text-sm leading-relaxed text-ink-soft max-w-2xl">
          {returnsPolicy.summary}
        </p>
      </div>

      <section
        className="flex flex-col gap-y-4"
        aria-labelledby="returns-cases"
      >
        <h2 id="returns-cases" className="editorial-heading text-2xl">
          What we do, case by case
        </h2>
        <ul className="grid grid-cols-1 gap-y-4">
          {returnsPolicy.cases.map((item) => (
            <li
              key={item.key}
              className="bg-paper-light border border-mist p-5 flex flex-col gap-y-2 font-sans text-sm text-ink-soft"
            >
              <span className="font-serif text-lg text-ink">{item.title}</span>
              <span className="text-ink">{item.remedy}</span>
              <span className="text-ink-muted">{item.action}</span>
              <span className="font-mono text-xs text-ink-muted">
                Window: {item.window}
              </span>
            </li>
          ))}
        </ul>
        <p className="font-sans text-sm text-ink-soft">
          {returnsPolicy.refundTiming}
        </p>
        <LocalizedClientLink
          href={policyPaths.returns}
          className="font-mono text-xs uppercase tracking-label underline underline-offset-4 text-ink hover:text-matcha w-fit transition-colors"
          data-testid="returns-policy-link"
        >
          Read the full returns policy
        </LocalizedClientLink>
      </section>

      <Divider className="border-mist" />

      <section
        className="flex flex-col gap-y-4"
        aria-labelledby="recent-orders"
      >
        <h2 id="recent-orders" className="editorial-heading text-2xl">
          Your recent orders
        </h2>
        {orders.length ? (
          <ul className="bg-paper-light border border-mist flex flex-col divide-y divide-mist">
            {orders.map((order) => (
              <li
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-sm"
              >
                <span className="text-ink font-medium">
                  Order #{order.display_id}
                  <span className="font-normal text-ink-muted">
                    {" "}
                    placed {formatOrderDate(order.created_at)}
                  </span>
                </span>
                <LocalizedClientLink
                  href={`/account/orders/details/${order.id}`}
                  className="btn-outline"
                  data-testid="returns-order-link"
                >
                  Open order
                </LocalizedClientLink>
              </li>
            ))}
          </ul>
        ) : (
          <p className="bg-paper-light border border-mist p-6 font-sans text-sm text-ink-soft">
            You have no orders yet. Once you order, you can track it, report a
            problem or start a return from here.
          </p>
        )}
        <p className="font-sans text-sm text-ink-muted">
          Returns and problems are handled on each order, so open the order
          first.
        </p>
      </section>

      <Divider className="border-mist" />

      <section
        className="bg-paper-light border border-mist p-6 flex flex-col gap-y-2 font-sans text-sm text-ink-soft"
        aria-labelledby="contact-us"
      >
        <h2 id="contact-us" className="editorial-heading text-xl">
          Contact us
        </h2>
        <p>
          Write to{" "}
          <a
            className="underline underline-offset-4 text-ink hover:text-matcha transition-colors"
            href={`mailto:${supportEmail}`}
          >
            {supportEmail}
          </a>{" "}
          with your order number. {supportPromise.responseTime}{" "}
          {supportPromise.hours}
        </p>
      </section>
    </div>
  )
}
