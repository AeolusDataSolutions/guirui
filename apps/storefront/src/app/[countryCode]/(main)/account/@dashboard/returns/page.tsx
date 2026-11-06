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
      <div className="flex flex-col gap-y-3">
        <Eyebrow>Returns & help</Eyebrow>
        <h1 className="text-2xl-semi">{returnsPolicy.name}</h1>
        <p className="text-base-regular">{returnsPolicy.intro}</p>
        <p className="text-base-regular">{returnsPolicy.summary}</p>
      </div>

      <section
        className="flex flex-col gap-y-4"
        aria-labelledby="returns-cases"
      >
        <h2 id="returns-cases" className="text-base-semi">
          What we do, case by case
        </h2>
        <ul className="flex flex-col gap-y-4">
          {returnsPolicy.cases.map((item) => (
            <li
              key={item.key}
              className="label-box p-4 flex flex-col gap-y-2 text-base-regular"
            >
              <span className="font-semibold">{item.title}</span>
              <span>{item.remedy}</span>
              <span className="text-ink-muted">{item.action}</span>
              <span className="text-ink-muted">Window: {item.window}</span>
            </li>
          ))}
        </ul>
        <p className="text-base-regular">{returnsPolicy.refundTiming}</p>
        <LocalizedClientLink
          href={policyPaths.returns}
          className="underline text-base-regular w-fit"
          data-testid="returns-policy-link"
        >
          Read the full returns policy
        </LocalizedClientLink>
      </section>

      <Divider />

      <section
        className="flex flex-col gap-y-4"
        aria-labelledby="recent-orders"
      >
        <h2 id="recent-orders" className="text-base-semi">
          Your recent orders
        </h2>
        {orders.length ? (
          <ul className="flex flex-col divide-y divide-ink border-y border-ink">
            {orders.map((order) => (
              <li
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-4 py-4 text-base-regular"
              >
                <span>
                  Order #{order.display_id}
                  <span className="text-ink-muted">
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
          <p className="text-base-regular">
            You have no orders yet. Once you order, you can track it, report a
            problem or start a return from here.
          </p>
        )}
        <p className="text-base-regular text-ink-muted">
          Returns and problems are handled on each order, so open the order
          first.
        </p>
      </section>

      <Divider />

      <section
        className="flex flex-col gap-y-2 text-base-regular"
        aria-labelledby="contact-us"
      >
        <h2 id="contact-us" className="text-base-semi">
          Contact us
        </h2>
        <p>
          Write to{" "}
          <a className="underline" href={`mailto:${supportEmail}`}>
            {supportEmail}
          </a>{" "}
          with your order number. {supportPromise.responseTime}{" "}
          {supportPromise.hours}
        </p>
      </section>
    </div>
  )
}
