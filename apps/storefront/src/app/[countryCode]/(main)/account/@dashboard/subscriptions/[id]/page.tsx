import { Metadata } from "next"
import { notFound } from "next/navigation"

import { retrieveCustomer } from "@lib/data/customer"
import { getRegion } from "@lib/data/regions"
import {
  listSubscriptionOrders,
  listSubscriptionPaymentMethods,
  retrieveSubscription,
} from "@lib/data/subscriptions"
import {
  isSubscriptionsEnabled,
  matchSubscriptionOrders,
} from "@lib/util/subscriptions"
import SubscriptionDetail from "@modules/account/components/subscriptions/subscription-detail"

export const metadata: Metadata = {
  title: "Subscription",
  description: "Manage your subscription.",
}

export default async function SubscriptionPage(props: {
  params: Promise<{ countryCode: string; id: string }>
}) {
  if (!isSubscriptionsEnabled()) {
    notFound()
  }

  const { countryCode, id } = await props.params

  const [subscription, customer, region] = await Promise.all([
    retrieveSubscription(id),
    retrieveCustomer(),
    getRegion(countryCode),
  ])

  if (!subscription || !customer || !region) {
    notFound()
  }

  const [paymentMethods, orders] = await Promise.all([
    listSubscriptionPaymentMethods(id),
    listSubscriptionOrders(),
  ])

  return (
    <div className="w-full" data-testid="subscription-page-wrapper">
      <SubscriptionDetail
        subscription={subscription}
        paymentMethods={paymentMethods}
        orders={matchSubscriptionOrders(orders, subscription)}
        savedAddresses={customer.addresses ?? []}
        region={region}
      />
    </div>
  )
}
