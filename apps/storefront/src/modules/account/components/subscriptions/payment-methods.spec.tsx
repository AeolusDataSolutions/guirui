import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

vi.mock("@lib/data/subscriptions", () => ({
  retryPayment: vi.fn(),
  selectPaymentMethod: vi.fn(),
  startSubscriptionCardSetup: vi.fn(),
}))
vi.mock("@lib/stripe", () => ({
  stripeForProvider: vi.fn(() => ({ key: "pk_test", promise: Promise.resolve(null) })),
  STRIPE_APPEARANCE: {},
}))
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

import PaymentMethods from "./payment-methods"

const base = {
  subscriptionId: "sub_1",
  methods: [],
  recovery: null,
  pastDue: false,
}

describe("PaymentMethods", () => {
  it("no longer tells customers to email support to add a card", () => {
    render(<PaymentMethods {...base} providerId="pp_stripe_stripe-ca" />)

    expect(screen.queryByText(/email/i)).not.toBeInTheDocument()
  })

  it("offers to add a card for a subscription that pays by Stripe card", () => {
    render(<PaymentMethods {...base} providerId="pp_stripe_stripe-ca" />)

    expect(screen.getByTestId("add-card-button")).toBeInTheDocument()
  })

  it("keeps the past-due retry button when the card needs replacing", () => {
    render(
      <PaymentMethods
        {...base}
        providerId="pp_stripe_stripe"
        pastDue
        recovery={{ attempt_count: 2, max_attempts: 4, last_error_message: "Your card has expired.", retry_eligible: true } as never}
      />
    )

    expect(screen.getByRole("alert")).toHaveTextContent("We could not take your last payment.")
    expect(screen.getByRole("button", { name: "Retry payment" })).toBeInTheDocument()
  })
})
