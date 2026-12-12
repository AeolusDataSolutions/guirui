import type { HttpTypes } from "@medusajs/types"
import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import Summary from "./summary"

vi.mock("@lib/data/cart", () => ({
  deleteLineItem: vi.fn(),
  updateLineItem: vi.fn(),
}))

const subscriptionItem = (quantity = 1) => ({
  id: "li_sub",
  variant_id: "var_1",
  quantity,
  metadata: {
    is_subscription: true,
    frequency_interval: "week",
    frequency_value: 4,
  },
})

const plainItem = { id: "li_plain", variant_id: "var_2", quantity: 1, metadata: null }

const makeCart = (items: unknown[]) =>
  ({
    id: "cart_1",
    email: "buyer@example.com",
    currency_code: "usd",
    region_id: "reg_1",
    items,
    shipping_address: { address_1: "1 Main St", country_code: "us" },
    shipping_methods: [{ id: "sm_1" }],
  }) as unknown as HttpTypes.StoreCart

describe("cart summary checkout button", () => {
  it("stays enabled and links to the address step for a mixed cart", () => {
    render(<Summary cart={makeCart([subscriptionItem(), plainItem])} />)

    const button = screen.getByTestId("checkout-button")
    expect(button.tagName).toBe("A")
    expect(button).toHaveAttribute("href", expect.stringContaining("step=address"))
  })

  it("stays enabled and links to the address step for multiple subscriptions", () => {
    render(
      <Summary
        cart={makeCart([
          subscriptionItem(),
          { ...subscriptionItem(), id: "li_sub2", variant_id: "var_2" },
        ])}
      />
    )

    const button = screen.getByTestId("checkout-button")
    expect(button.tagName).toBe("A")
    expect(button).toHaveAttribute("href", expect.stringContaining("step=address"))
  })

  it("uses the normal step for a mixed cart when single checkout is enabled", () => {
    vi.stubEnv("NEXT_PUBLIC_MIXED_SUBSCRIPTION_CHECKOUT_ENABLED", "true")
    try {
      render(<Summary cart={makeCart([subscriptionItem(), plainItem])} />)

      const button = screen.getByTestId("checkout-button")
      expect(button.tagName).toBe("A")
      expect(button).toHaveAttribute(
        "href",
        expect.stringContaining("step=payment")
      )
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it("is disabled for a subscription line with quantity above one", () => {
    render(<Summary cart={makeCart([subscriptionItem(2)])} />)

    const button = screen.getByTestId("checkout-button")
    expect(button.tagName).toBe("BUTTON")
    expect(button).toBeDisabled()
  })
})
