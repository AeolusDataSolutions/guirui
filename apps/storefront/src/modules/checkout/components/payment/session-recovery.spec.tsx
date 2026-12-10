import { render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { writeStoredPaymentSummary } from "@lib/util/payment-summary"

import Payment from "./index"

const mocks = vi.hoisted(() => ({
  step: "review" as string,
  replace: vi.fn(),
  push: vi.fn(),
  initiatePaymentSession: vi.fn(),
  initiateSubscriptionPaymentSession: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  usePathname: () => "/us/checkout",
  useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
  useSearchParams: () => new URLSearchParams(`step=${mocks.step}`),
}))
vi.mock("@lib/data/cart", () => ({
  initiatePaymentSession: mocks.initiatePaymentSession,
}))
vi.mock("@lib/data/subscriptions", () => ({
  initiateSubscriptionPaymentSession: mocks.initiateSubscriptionPaymentSession,
  prepareSubscriptionPayment: vi.fn(),
}))
vi.mock("@modules/checkout/components/payment-container", () => ({
  default: () => null,
  StripePaymentContainer: () => null,
}))

const PROVIDER = "pp_stripe_stripe"

const makeCart = (sessions: unknown[], shipping = [{ id: "sm_1" }]) =>
  ({
    id: "cart_1",
    total: 5000,
    shipping_methods: shipping,
    payment_collection: { payment_sessions: sessions },
  }) as never

const pending = [{ id: "payses_1", provider_id: PROVIDER, status: "pending" }]

const ui = (cart: never) => (
  <Payment cart={cart} availablePaymentMethods={[{ id: PROVIDER }]} />
)

describe("Payment session recovery", () => {
  beforeEach(() => {
    window.sessionStorage.clear()
    mocks.step = "review"
    mocks.replace.mockReset()
    mocks.push.mockReset()
    mocks.initiatePaymentSession.mockReset().mockResolvedValue(undefined)
  })

  it("redirects review to payment when the session is missing", () => {
    render(ui(makeCart([])))
    expect(mocks.replace).toHaveBeenCalledTimes(1)
    expect(mocks.replace).toHaveBeenCalledWith("/us/checkout?step=payment", {
      scroll: false,
    })
  })

  it("does not redirect review when a pending session exists", () => {
    render(ui(makeCart(pending)))
    expect(mocks.replace).not.toHaveBeenCalled()
  })

  it("does not redirect review without shipping methods", () => {
    render(ui(makeCart([], [])))
    expect(mocks.replace).not.toHaveBeenCalled()
  })

  it("auto-starts a session once for the selected provider on the open step", async () => {
    mocks.step = "payment"
    const { rerender } = render(ui(makeCart(pending)))
    expect(mocks.initiatePaymentSession).not.toHaveBeenCalled()

    // refresh drops the session
    rerender(ui(makeCart([])))
    await waitFor(() =>
      expect(mocks.initiatePaymentSession).toHaveBeenCalledTimes(1)
    )
    expect(mocks.initiatePaymentSession.mock.calls[0][1]).toEqual({
      provider_id: PROVIDER,
    })

    rerender(ui(makeCart([])))
    rerender(ui(makeCart([])))
    expect(mocks.initiatePaymentSession).toHaveBeenCalledTimes(1)
  })

  it("starts again for a later missing-session episode", async () => {
    mocks.step = "payment"
    const { rerender } = render(ui(makeCart(pending)))
    rerender(ui(makeCart([])))
    await waitFor(() =>
      expect(mocks.initiatePaymentSession).toHaveBeenCalledTimes(1)
    )
    rerender(ui(makeCart(pending)))
    rerender(ui(makeCart([])))
    await waitFor(() =>
      expect(mocks.initiatePaymentSession).toHaveBeenCalledTimes(2)
    )
  })

  it("does not auto-start when a session exists", () => {
    mocks.step = "payment"
    render(ui(makeCart(pending)))
    expect(mocks.initiatePaymentSession).not.toHaveBeenCalled()
  })

  it("does not auto-start when several methods exist and none was selected", () => {
    mocks.step = "payment"
    render(
      <Payment
        cart={makeCart([])}
        availablePaymentMethods={[{ id: PROVIDER }, { id: "pp_system_default" }]}
      />
    )
    expect(mocks.initiatePaymentSession).not.toHaveBeenCalled()
  })

  it("preselects the only method and starts its session when remounted without one", async () => {
    // A cart change remounts Payment after Medusa dropped the session, so
    // there is no session to remember the provider from.
    mocks.step = "payment"
    render(ui(makeCart([])))
    await waitFor(() =>
      expect(mocks.initiatePaymentSession).toHaveBeenCalledTimes(1)
    )
    expect(mocks.initiatePaymentSession.mock.calls[0][1]).toEqual({
      provider_id: PROVIDER,
    })
  })

  it("surfaces an auto-start failure and does not retry", async () => {
    mocks.step = "payment"
    mocks.initiatePaymentSession.mockRejectedValue(new Error("boom"))
    const { rerender } = render(ui(makeCart(pending)))
    rerender(ui(makeCart([])))
    await waitFor(() =>
      expect(screen.getByTestId("payment-method-error-message")).toHaveTextContent(
        "boom"
      )
    )
    rerender(ui(makeCart([])))
    expect(mocks.initiatePaymentSession).toHaveBeenCalledTimes(1)
  })

  it("clears the card summary once the session is gone", () => {
    mocks.step = "review"
    writeStoredPaymentSummary("payses_1", {
      type: "card",
      brand: "visa",
      last4: "4242",
    })
    const { rerender } = render(ui(makeCart(pending)))
    expect(screen.getByTestId("payment-details-summary")).toHaveTextContent(
      "4242"
    )
    rerender(ui(makeCart([])))
    expect(screen.queryByTestId("payment-details-summary")).toBeNull()
  })
})
