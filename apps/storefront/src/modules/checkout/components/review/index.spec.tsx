import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { CheckoutPaymentProvider } from "../payment-wrapper/checkout-payment-context"
import Review from "./index"

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("step=review"),
}))
vi.mock("../payment-button", () => ({
  default: () => <button data-testid="submit-order-button">Place order</button>,
}))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}))

const STRIPE = "pp_stripe_stripe"
const MANUAL = "pp_system_default"

const base = {
  id: "cart_1",
  total: 5000,
  shipping_address: { id: "addr_1" },
  shipping_methods: [{ id: "sm_1" }],
}

const withSessions = (sessions: unknown[]) =>
  ({ ...base, payment_collection: { payment_sessions: sessions } }) as never

const renderReview = (
  cart: never,
  { provider = STRIPE, confirmed = false } = {}
) =>
  render(
    <CheckoutPaymentProvider
      initialProviderId={provider}
      initialDetailsConfirmed={confirmed}
    >
      <Review cart={cart} />
    </CheckoutPaymentProvider>
  )

describe("Review readiness", () => {
  it("is ready for a Stripe-like method once details are confirmed, without any session", () => {
    renderReview(withSessions([]), { confirmed: true })
    expect(screen.getByTestId("submit-order-button")).toBeTruthy()
  })

  it("stays ready when a cart change drops the session", () => {
    const { rerender } = renderReview(
      withSessions([{ id: "s1", provider_id: STRIPE, status: "pending" }]),
      { confirmed: true }
    )
    rerender(
      <CheckoutPaymentProvider
        initialProviderId={STRIPE}
        initialDetailsConfirmed
      >
        <Review cart={withSessions([])} />
      </CheckoutPaymentProvider>
    )
    expect(screen.getByTestId("submit-order-button")).toBeTruthy()
  })

  it("is not ready for a Stripe-like method before details are confirmed, even with a session", () => {
    renderReview(
      withSessions([{ id: "s1", provider_id: STRIPE, status: "pending" }])
    )
    expect(screen.queryByTestId("submit-order-button")).toBeNull()
  })

  it("is ready for the manual provider with its pending session", () => {
    renderReview(
      withSessions([{ id: "s1", provider_id: MANUAL, status: "pending" }]),
      { provider: MANUAL }
    )
    expect(screen.getByTestId("submit-order-button")).toBeTruthy()
  })

  it("is not ready for the manual provider without a pending session", () => {
    renderReview(
      withSessions([{ id: "s1", provider_id: MANUAL, status: "canceled" }]),
      { provider: MANUAL }
    )
    expect(screen.queryByTestId("submit-order-button")).toBeNull()
  })

  it("is ready when paid by gift card", () => {
    renderReview(
      { ...base, total: 0, gift_cards: [{ id: "gc_1" }] } as never,
      { provider: "" }
    )
    expect(screen.getByTestId("submit-order-button")).toBeTruthy()
  })
})
