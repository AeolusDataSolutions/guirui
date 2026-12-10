import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { writeStoredPaymentSummary } from "@lib/util/payment-summary"

import Payment from "./index"

vi.mock("next/navigation", () => ({
  usePathname: () => "/us/checkout",
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams("step=review"),
}))
vi.mock("@lib/data/cart", () => ({ initiatePaymentSession: vi.fn() }))
vi.mock("@lib/data/subscriptions", () => ({
  initiateSubscriptionPaymentSession: vi.fn(),
  prepareSubscriptionPayment: vi.fn(),
}))
vi.mock("@modules/checkout/components/payment-container", () => ({
  default: () => null,
  StripePaymentContainer: () => null,
}))

const SESSION_ID = "payses_1"

const cart = {
  id: "cart_1",
  total: 5000,
  shipping_methods: [{ id: "sm_1" }],
  payment_collection: {
    payment_sessions: [
      { id: SESSION_ID, provider_id: "pp_stripe_stripe", status: "pending" },
    ],
  },
} as never

const renderPayment = () =>
  render(
    <Payment cart={cart} availablePaymentMethods={[{ id: "pp_stripe_stripe" }]} />
  )

describe("Payment summary (collapsed)", () => {
  beforeEach(() => window.sessionStorage.clear())

  it("shows brand, last 4 and expiry for a card", () => {
    writeStoredPaymentSummary(SESSION_ID, {
      type: "card",
      brand: "visa",
      last4: "4242",
      expMonth: 12,
      expYear: 2034,
    })
    renderPayment()

    expect(screen.getByTestId("payment-method-summary")).toHaveTextContent(/^Card$/)
    expect(screen.getByTestId("payment-details-summary")).toHaveTextContent(
      "Visa •••• 4242"
    )
    expect(screen.getByTestId("payment-details-summary")).toHaveTextContent(
      "Expires 12/34"
    )
    expect(screen.queryByText("Another step will appear")).toBeNull()
  })

  it("shows a wallet label and no details column", () => {
    writeStoredPaymentSummary(SESSION_ID, { type: "apple_pay" })
    renderPayment()

    expect(screen.getByTestId("payment-method-summary")).toHaveTextContent(
      "Apple Pay"
    )
    expect(screen.queryByTestId("payment-details-summary")).toBeNull()
    expect(screen.queryByText("Another step will appear")).toBeNull()
  })

  it("falls back to the provider title when nothing was captured", () => {
    renderPayment()

    expect(screen.getByTestId("payment-method-summary")).toHaveTextContent(
      "Card or wallet"
    )
    expect(screen.queryByTestId("payment-details-summary")).toBeNull()
    expect(screen.queryByText("Another step will appear")).toBeNull()
  })

  it("ignores a summary stored for another payment session", () => {
    writeStoredPaymentSummary("payses_other", {
      type: "card",
      brand: "visa",
      last4: "4242",
    })
    renderPayment()

    expect(screen.getByTestId("payment-method-summary")).toHaveTextContent(
      "Card or wallet"
    )
  })
})
