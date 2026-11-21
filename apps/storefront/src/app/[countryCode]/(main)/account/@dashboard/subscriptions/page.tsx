import { Metadata } from "next"
import { notFound } from "next/navigation"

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

  const [items, orders] = await Promise.all([
    listSubscriptionsWithDetail(),
    listSubscriptionOrders(),
  ])

  return (
    <div className="w-full" data-testid="subscriptions-page-wrapper">
      <div className="mb-8 flex flex-col gap-y-4">
        <h1 className="text-2xl-semi">Subscriptions</h1>
        <p className="text-base-regular">
          Skip, pause or cancel any time. Changes to your next delivery apply to
          the renewal that follows.
        </p>
      </div>
      {items === null ? (
        <p className="text-base-regular" data-testid="subscriptions-error">
          We could not load your subscriptions. Refresh the page or try again in
          a moment.
        </p>
      ) : (
        <SubscriptionList items={items} orders={orders} />
      )}
    </div>
  )
}
