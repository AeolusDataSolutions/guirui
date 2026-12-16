import { Metadata } from "next"

import OrderOverview from "@modules/account/components/order-overview"
import { notFound } from "next/navigation"
import { listOrders } from "@lib/data/orders"
import { retrieveCustomer } from "@lib/data/customer"
import TransferRequestForm from "@modules/account/components/transfer-request-form"

export const metadata: Metadata = {
  title: "Orders",
  description: "Overview of your previous orders.",
}

export default async function Orders() {
  const customer = await retrieveCustomer().catch(() => null)
  if (!customer) {
    return null
  }

  const orders = await listOrders().catch(() => null)

  if (!orders) {
    notFound()
  }

  return (
    <div className="w-full" data-testid="orders-page-wrapper">
      <div className="mb-8 pb-6 border-b border-mist flex flex-col gap-y-2">
        <h1 className="display text-storefront-section small:text-storefront-display">Orders</h1>
        <p className="font-sans text-sm leading-relaxed text-ink-soft max-w-2xl mt-1">
          View your previous orders and their status. Open an order to track it,
          report a problem or start a return for unopened items.
        </p>
      </div>
      <div className="flex flex-col gap-y-8">
        <OrderOverview orders={orders} />
        <TransferRequestForm accountEmail={customer?.email} />
      </div>
    </div>
  )
}
