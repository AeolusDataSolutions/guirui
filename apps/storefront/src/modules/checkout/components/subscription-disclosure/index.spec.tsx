import type { HttpTypes } from "@medusajs/types"
import { render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { SubscriptionOffer } from "@lib/util/subscription-types"

import SubscriptionDisclosure from "./index"

const subscriptionItem = (over: Record<string, unknown>) => ({
  quantity: 1,
  metadata: {
    is_subscription: true,
    frequency_interval: "week",
    frequency_value: 4,
  },
  ...over,
})

const cart = {
  id: "cart_1",
  currency_code: "usd",
  total: 100,
  items: [
    subscriptionItem({
      id: "li_1",
      product_id: "prod_1",
      variant_id: "var_1",
      product_title: "Ceremonial Matcha",
      variant_title: "Refillable Tin",
      unit_price: 30,
    }),
    subscriptionItem({
      id: "li_2",
      product_id: "prod_2",
      variant_id: "var_2",
      product_title: "Hojicha",
      variant_title: "30g Refill",
      unit_price: 40,
      metadata: {
        is_subscription: true,
        frequency_interval: "month",
        frequency_value: 1,
      },
    }),
    { id: "li_plain", quantity: 1, metadata: null },
  ],
} as unknown as HttpTypes.StoreCart

const offers: SubscriptionOffer[] = [
  {
    product_id: "prod_1",
    variant_id: "var_1",
    allowed_frequencies: [
      {
        frequency_interval: "week",
        frequency_value: 4,
        label: "Every 4 weeks",
        discount: { type: "percentage", value: 10 },
      },
    ],
    minimum_cycles: null,
    trial_days: null,
  },
  {
    product_id: "prod_2",
    variant_id: "var_2",
    allowed_frequencies: [
      {
        frequency_interval: "month",
        frequency_value: 1,
        label: "Every month",
        discount: { type: "fixed", value: 5 },
      },
    ],
    minimum_cycles: null,
    trial_days: null,
  },
]

const renderDisclosure = (nextCart = cart) =>
  render(
    <SubscriptionDisclosure
      cart={nextCart}
      offers={offers}
      acknowledged={false}
      onAcknowledge={() => {}}
    />
  )

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_MIXED_SUBSCRIPTION_CHECKOUT_ENABLED", "true")
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("mixed subscription consent copy", () => {
  it("lists every subscription with product, variant, cadence and renewal price", () => {
    renderDisclosure()

    const lines = screen.getAllByTestId("subscription-consent-line")
    expect(lines).toHaveLength(2)
    expect(lines[0]).toHaveTextContent("Ceremonial Matcha")
    expect(lines[0]).toHaveTextContent("Refillable Tin")
    expect(lines[0]).toHaveTextContent("$27.00")
    expect(lines[0]).toHaveTextContent("every 4 weeks")

    expect(lines[1]).toHaveTextContent("Hojicha")
    expect(lines[1]).toHaveTextContent("30g Refill")
    expect(lines[1]).toHaveTextContent("$35.00")
    expect(lines[1]).toHaveTextContent("every month")
  })

  it("still renders the acknowledgement the shopper must tick", () => {
    renderDisclosure()

    expect(screen.getByTestId("subscription-acknowledge")).toBeInTheDocument()
  })

  it("hides itself when a line no longer matches its offer", () => {
    const changed = {
      ...cart,
      items: [
        {
          ...(cart.items as unknown as Array<Record<string, unknown>>)[0],
          variant_id: "var_other",
        },
      ],
    } as unknown as HttpTypes.StoreCart
    render(
      <SubscriptionDisclosure
        cart={changed}
        offers={offers}
        acknowledged={false}
        onAcknowledge={() => {}}
      />
    )

    expect(screen.queryByTestId("subscription-disclosure")).not.toBeInTheDocument()
  })
})
