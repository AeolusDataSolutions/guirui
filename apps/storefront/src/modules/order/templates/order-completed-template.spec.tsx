import type { HttpTypes } from "@medusajs/types"
import { render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({
  pending: [] as Array<{ id: string }>,
  emailSignIn: false,
}))

vi.mock("server-only", () => ({}))
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
}))
vi.mock("next/navigation", () => ({ useParams: () => ({ countryCode: "ca" }) }))
vi.mock("@lib/data/pending-carts", () => ({
  getLivePendingCarts: vi.fn(async () => state.pending),
}))
vi.mock("@lib/data/subscription-sign-in-flag", () => ({
  isSubscriptionEmailSignInEnabled: () => state.emailSignIn,
}))
vi.mock("@modules/order/components/items", () => ({
  default: () => <div data-testid="items" />,
}))
vi.mock("@modules/common/components/cart-totals", () => ({
  default: () => <div data-testid="totals" />,
}))
vi.mock("@modules/order/components/subscription-confirmation", () => ({
  default: () => <div data-testid="subscription-confirmation" />,
}))
vi.mock("@modules/order/components/flight-credit", () => ({
  default: () => <div data-testid="flight-credit" />,
}))
vi.mock("@modules/order/components/fulfillment-tracking", () => ({
  default: () => <div data-testid="fulfillment-tracking" />,
}))
vi.mock("@modules/order/components/shipping-address-map", () => ({
  default: () => null,
}))

import OrderCompletedTemplate from "./order-completed-template"

const order = {
  id: "order_1",
  display_id: 42,
  email: "buyer@example.com",
  currency_code: "cad",
  created_at: "2026-12-10T15:31:35.000Z",
  items: [{ id: "li_1", metadata: {} }],
  shipping_address: { first_name: "A", last_name: "B", country_code: "ca" },
  shipping_methods: [{ name: "Standard", total: 5 }],
  payment_collections: [
    {
      payments: [
        {
          provider_id: "pp_stripe_stripe",
          amount: 300,
          created_at: "2026-12-10T15:31:35.000Z",
          data: {
            payment_method: {
              type: "card",
              card: { brand: "visa", last4: "4242", exp_month: 1, exp_year: 2028 },
            },
          },
        },
      ],
    },
  ],
} as unknown as HttpTypes.StoreOrder

const renderTemplate = async (
  over: Partial<{ order: HttpTypes.StoreOrder; guest: boolean }> = {}
) =>
  render(
    await OrderCompletedTemplate({
      order,
      guest: true,
      flightCreditCode: null,
      fulfillments: null,
      ...over,
    })
  )

beforeEach(() => {
  state.pending = []
  state.emailSignIn = false
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("order confirmation", () => {
  it("hides the pending-checkout notice when no live cart remains", async () => {
    await renderTemplate()
    expect(screen.queryByTestId("split-carts-notice")).not.toBeInTheDocument()
  })

  it("hides the split notice when single mixed checkout is enabled", async () => {
    vi.stubEnv("NEXT_PUBLIC_MIXED_SUBSCRIPTION_CHECKOUT_ENABLED", "true")
    state.pending = [{ id: "cart_2" }]

    await renderTemplate()

    expect(screen.queryByTestId("split-carts-notice")).not.toBeInTheDocument()
  })

  it("shows the notice for one live pending cart", async () => {
    state.pending = [{ id: "cart_2" }]
    await renderTemplate()
    const notice = screen.getByTestId("split-carts-notice")
    expect(notice).toHaveTextContent("One more step")
    expect(notice).toHaveTextContent(
      "Your subscription and one-time items check out separately."
    )
    expect(screen.getByTestId("split-carts-checkout-link")).toHaveTextContent(
      "Finish checkout"
    )
  })

  it("counts several live pending carts", async () => {
    state.pending = [{ id: "a" }, { id: "b" }]
    await renderTemplate()
    expect(screen.getByTestId("split-carts-notice")).toHaveTextContent(
      "2 more carts to check out"
    )
  })

  it("shows the public order code instead of the sequential number", async () => {
    await renderTemplate({
      order: { ...order, order_code: { code: "GR-7K3M9Q" } } as unknown as HttpTypes.StoreOrder,
    })
    expect(screen.getByTestId("order-id")).toHaveTextContent("GR-7K3M9Q")
    expect(screen.getByTestId("order-id")).not.toHaveTextContent("42")
  })

  it("falls back to #display_id when the order has no code", async () => {
    await renderTemplate()
    expect(screen.getByTestId("order-id")).toHaveTextContent("#42")
  })

  it("puts order facts in the header", async () => {
    await renderTemplate()
    expect(screen.getByTestId("order-id")).toHaveTextContent("42")
    expect(screen.getByTestId("order-email")).toHaveTextContent("buyer@example.com")
    expect(screen.getByTestId("order-date")).toHaveTextContent("Dec 10, 2026")
  })

  it("orders sections by what a shopper needs after paying", async () => {
    state.pending = [{ id: "cart_2" }]
    const sub = {
      ...order,
      items: [
        {
          id: "li_s",
          metadata: { is_subscription: true, frequency_interval: "week", frequency_value: 4 },
        },
      ],
    } as unknown as HttpTypes.StoreOrder
    await renderTemplate({ order: sub })
    const ids = [
      "order-confirmation-header",
      "split-carts-notice",
      "subscription-confirmation",
      "order-summary",
      "delivery-payment",
      "next-steps",
      "fulfillment-tracking",
      "flight-credit",
      "account-prompt",
    ]
    const nodes = ids.map((id) => screen.getByTestId(id))
    for (let i = 1; i < nodes.length; i++) {
      expect(
        nodes[i - 1].compareDocumentPosition(nodes[i]) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy()
    }
  })

  it("does not repeat the returns policy or the order email below the header", async () => {
    await renderTemplate()
    expect(screen.queryByTestId("returns-summary")).toBeNull()
    expect(screen.queryByTestId("shipping-contact-summary")).toBeNull()
  })

  it("shows card details with brand, last4 and expiry in payment", async () => {
    await renderTemplate()
    expect(screen.getByTestId("payment-method")).toHaveTextContent("Visa •••• 4242")
    expect(screen.getByTestId("payment-expiry")).toHaveTextContent("Expires 01/28")
    expect(screen.getByTestId("payment-amount")).toHaveTextContent(
      "Paid CA$300.00 on Dec 10, 2026"
    )
  })

  it("keeps hiding the account prompt for guest subscription buyers with email sign-in", async () => {
    state.emailSignIn = true
    const sub = {
      ...order,
      items: [{ id: "li_s", metadata: { is_subscription: true, frequency_interval: "week", frequency_value: 4 } }],
    } as unknown as HttpTypes.StoreOrder
    await renderTemplate({ order: sub })
    expect(screen.queryByTestId("account-prompt")).not.toBeInTheDocument()
  })
})
