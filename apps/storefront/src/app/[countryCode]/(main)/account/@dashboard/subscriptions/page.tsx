import { Metadata } from "next"
import { notFound } from "next/navigation"

import { retrieveCustomer } from "@lib/data/customer"
import {
  listSubscriptionOrders,
  listSubscriptionsWithDetail,
} from "@lib/data/subscriptions"
import { isSubscriptionsEnabled } from "@lib/util/subscriptions"
import SubscriptionList from "@modules/account/components/subscriptions/subscription-list"

export const metadata: Metadata = {
  title: "Subscriptions",
  description: "Manage your subscriptions.",
}

export default async function Subscriptions() {
  if (!isSubscriptionsEnabled()) {
    notFound()
  }

  // The parallel login slot is shown for signed-out deep links. Return nothing
  // here so this dashboard page cannot 404 or fetch customer data first.
  const customer = await retrieveCustomer()

  if (!customer) {
    return null
  }

  const [items, orders] = await Promise.all([
    listSubscriptionsWithDetail(),
    listSubscriptionOrders(),
  ])

  return (
    <div className="w-full" data-testid="subscriptions-page-wrapper">
      <div className="mb-8 pb-6 border-b border-mist flex flex-col gap-y-2">
        <h1 className="display text-storefront-section small:text-storefront-display">
          Subscriptions
        </h1>
        <p className="font-sans text-sm leading-relaxed text-ink-soft max-w-2xl mt-1">
          Skip, pause or cancel any time. Changes to your next delivery apply to
          the renewal that follows.
        </p>
      </div>
      {items === null ? (
        <p
          role="alert"
          className="bg-ember/10 border border-ember/30 text-ember p-5 font-sans text-sm"
          data-testid="subscriptions-error"
        >
          We could not load your subscriptions. Refresh the page or try again in
          a moment.
        </p>
      ) : (
        <SubscriptionList items={items} orders={orders} />
      )}
    </div>
  )
}
