"use client"

import { Eyebrow } from "@modules/common/components/label"
import OrderCard from "../order-card"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"

const OrderOverview = ({ orders }: { orders: HttpTypes.StoreOrder[] }) => {
  if (orders?.length) {
    return (
      <div className="flex flex-col gap-y-10 w-full">
        {orders.map((o) => (
          <div key={o.id}>
            <OrderCard order={o} />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div
      className="w-full flex flex-col items-start gap-y-3"
      data-testid="no-orders-container"
    >
      <Eyebrow>Orders</Eyebrow>
      <h2 className="editorial-heading text-storefront-mobile-heading">Nothing to see here</h2>
      <p className="font-sans text-sm text-ink-soft leading-relaxed">
        You don&apos;t have any orders yet, let us change that {":)"}
      </p>
      <div className="mt-3">
        <LocalizedClientLink
          href="/"
          className="btn-ink"
          data-testid="continue-shopping-button"
        >
          Continue shopping
        </LocalizedClientLink>
      </div>
    </div>
  )
}

export default OrderOverview
