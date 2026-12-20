import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { writeStoredPaymentSummary } from "@lib/util/payment-summary"
import { CheckoutPaymentProvider } from "@modules/checkout/components/payment-wrapper/checkout-payment-context"

import Payment from "./index"

const STRIPE = "pp_stripe_stripe"
const MANUAL = "pp_system_default"

const mocks = vi.hoisted(() => ({
  step: "review" as string,
  replace: vi.fn(),
  push: vi.fn(),
  initiatePaymentSession: vi.fn(),
  initiateSubscriptionPaymentSession: vi.fn(),
  prepareSubscriptionPayment: vi.fn(),
  capture: vi.fn(),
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
  prepareSubscriptionPayment: mocks.prepareSubscriptionPayment,
}))
vi.mock("@modules/checkout/components/payment-container", () => ({
  default: ({ paymentProviderId }: { paymentProviderId: string }) => (
    <div data-testid={`container-${paymentProviderId}`} />
  ),
  StripePaymentContainer: ({
    setPaymentComplete,
    onPaymentTypeChange,
    captureRef,
  }: {
    setPaymentComplete: (c: boolean) => void
    onPaymentTypeChange: (t: string) => void
    captureRef: { current: unknown }
  }) => {
    captureRef.current = mocks.capture
    return (
      <>
        <button
          data-testid="fill-card"
          onClick={() => {
            onPaymentTypeChange("card")
            setPaymentComplete(true)
          }}
        />
        <button
          data-testid="clear-card"
          onClick={() => setPaymentComplete(false)}
        />
      </>
    )
  },
}))

const makeCart = (over: Record<string, unknown> = {}) =>
  ({
    id: "cart_1",
    total: 50,
    items: [],
    shipping_methods: [{ id: "sm_1" }],
    payment_collection: { payment_sessions: [] },
    ...over,
  }) as never

const pendingStripe = {
  payment_collection: {
    payment_sessions: [
      { id: "payses_1", provider_id: STRIPE, status: "pending" },
    ],
  },
}

const ui = (
  cart: never,
  { provider = STRIPE, confirmed = false, methods = [{ id: STRIPE }] } = {}
) => (
  <CheckoutPaymentProvider
    initialProviderId={provider}
    initialDetailsConfirmed={confirmed}
  >
    <Payment cart={cart} availablePaymentMethods={methods} />
  </CheckoutPaymentProvider>
)

describe("Payment (deferred intent)", () => {
  beforeEach(() => {
    window.sessionStorage.clear()
    mocks.step = "review"
    mocks.replace.mockReset()
    mocks.push.mockReset()
    mocks.initiatePaymentSession.mockReset().mockResolvedValue(undefined)
    mocks.initiateSubscriptionPaymentSession.mockReset().mockResolvedValue({ ok: true })
    mocks.prepareSubscriptionPayment.mockReset().mockResolvedValue({ ok: true })
    mocks.capture
      .mockReset()
      .mockResolvedValue({ status: "ok", card: { type: "card", brand: "visa", last4: "4242" } })
  })

  describe("review redirect", () => {
    it("reopens payment when details are not confirmed in memory (reload)", () => {
      render(ui(makeCart(pendingStripe)))
      expect(mocks.replace).toHaveBeenCalledTimes(1)
      expect(mocks.replace).toHaveBeenCalledWith("/us/checkout?step=payment", {
        scroll: false,
      })
    })

    it("stays on review when details are confirmed, with or without a session", () => {
      const { rerender } = render(ui(makeCart(pendingStripe), { confirmed: true }))
      rerender(ui(makeCart(), { confirmed: true }))
      expect(mocks.replace).not.toHaveBeenCalled()
    })

    it("does not redirect without shipping methods", () => {
      render(ui(makeCart({ shipping_methods: [] })))
      expect(mocks.replace).not.toHaveBeenCalled()
    })

    it("does not redirect when paid by gift card", () => {
      render(
        ui(makeCart({ total: 0, gift_cards: [{ id: "gc" }] }), { provider: "" })
      )
      expect(mocks.replace).not.toHaveBeenCalled()
    })

    it("does not redirect the manual provider that has its session", () => {
      render(
        ui(
          makeCart({
            payment_collection: {
              payment_sessions: [
                { id: "s", provider_id: MANUAL, status: "pending" },
              ],
            },
          }),
          { provider: MANUAL, methods: [{ id: MANUAL }] }
        )
      )
      expect(mocks.replace).not.toHaveBeenCalled()
    })
  })

  describe("no session management on the payment step", () => {
    it("never starts a session on its own", () => {
      mocks.step = "payment"
      const { rerender } = render(ui(makeCart(pendingStripe)))
      rerender(ui(makeCart()))
      rerender(ui(makeCart()))
      expect(mocks.initiatePaymentSession).not.toHaveBeenCalled()
      expect(mocks.initiateSubscriptionPaymentSession).not.toHaveBeenCalled()
    })

    it("does not start a session when a Stripe method is picked", () => {
      mocks.step = "payment"
      render(
        ui(makeCart(), {
          provider: "",
          methods: [{ id: STRIPE }, { id: MANUAL }],
        })
      )
      expect(mocks.initiatePaymentSession).not.toHaveBeenCalled()
    })
  })

  describe("continue to review", () => {
    let pushState: ReturnType<typeof vi.spyOn>
    afterEach(() => pushState.mockRestore())
    beforeEach(() => {
      mocks.step = "payment"
      pushState = vi.spyOn(window.history, "pushState").mockImplementation(() => {})
    })

    it("is disabled until the Payment Element reports complete", () => {
      render(ui(makeCart()))
      const button = screen.getByTestId("submit-payment-button")
      expect(button).toBeDisabled()
      expect(button).toHaveTextContent("Continue to review")

      fireEvent.click(screen.getByTestId("fill-card"))
      expect(button).not.toBeDisabled()

      fireEvent.click(screen.getByTestId("clear-card"))
      expect(button).toBeDisabled()
    })

    it("captures the card, confirms the details and goes to review without a session", async () => {
      render(ui(makeCart()))
      fireEvent.click(screen.getByTestId("fill-card"))
      fireEvent.click(screen.getByTestId("submit-payment-button"))

      // Client-only: a server fetch that fails would reload the page and
      // silently clear the card the shopper typed.
      await waitFor(() => expect(pushState).toHaveBeenCalledTimes(1))
      expect(pushState).toHaveBeenCalledWith(
        null,
        "",
        "/us/checkout?step=review"
      )
      expect(mocks.push).not.toHaveBeenCalled()
      expect(mocks.capture).toHaveBeenCalledTimes(1)
      expect(mocks.initiatePaymentSession).not.toHaveBeenCalled()
      expect(window.sessionStorage.getItem("guirui:payment-summary")).toContain(
        "cart_1"
      )
    })

    it("stays on the step when the Payment Element rejects the details", async () => {
      mocks.capture.mockResolvedValue({ status: "error", message: "Card incomplete" })
      render(ui(makeCart()))
      fireEvent.click(screen.getByTestId("fill-card"))
      fireEvent.click(screen.getByTestId("submit-payment-button"))

      expect(
        await screen.findByTestId("payment-method-error-message")
      ).toHaveTextContent("Card incomplete")
      expect(mocks.push).not.toHaveBeenCalled()
    })

    it("starts the manual provider's session as before", async () => {
      render(
        ui(makeCart(), { provider: MANUAL, methods: [{ id: MANUAL }] })
      )
      fireEvent.click(screen.getByTestId("submit-payment-button"))

      await waitFor(() => expect(mocks.push).toHaveBeenCalled())
      expect(mocks.initiatePaymentSession).toHaveBeenCalledWith(
        expect.anything(),
        { provider_id: MANUAL }
      )
    })
  })

  describe("collapsed summary", () => {
    it("shows brand, last 4 and expiry for a confirmed card", () => {
      writeStoredPaymentSummary("cart_1", {
        type: "card",
        brand: "visa",
        last4: "4242",
        expMonth: 12,
        expYear: 2034,
      })
      render(ui(makeCart(), { confirmed: true }))

      expect(screen.getByTestId("payment-method-summary")).toHaveTextContent(/^Card$/)
      expect(screen.getByTestId("payment-details-summary")).toHaveTextContent(
        "Visa •••• 4242"
      )
      expect(screen.getByTestId("payment-details-summary")).toHaveTextContent(
        "Expires 12/34"
      )
    })

    it("shows a wallet label and no details column", () => {
      writeStoredPaymentSummary("cart_1", { type: "apple_pay" })
      render(ui(makeCart(), { confirmed: true }))

      expect(screen.getByTestId("payment-method-summary")).toHaveTextContent(
        "Apple Pay"
      )
      expect(screen.queryByTestId("payment-details-summary")).toBeNull()
    })

    it("falls back to the provider title when nothing was captured", () => {
      render(ui(makeCart(), { confirmed: true }))
      expect(screen.getByTestId("payment-method-summary")).toHaveTextContent(
        "Card or wallet"
      )
      expect(screen.queryByTestId("payment-details-summary")).toBeNull()
    })

    it("ignores a summary stored for another cart", () => {
      writeStoredPaymentSummary("cart_other", {
        type: "card",
        brand: "visa",
        last4: "4242",
      })
      render(ui(makeCart(), { confirmed: true }))
      expect(screen.getByTestId("payment-method-summary")).toHaveTextContent(
        "Card or wallet"
      )
    })

    it("keeps the card summary when a cart change drops the session", () => {
      writeStoredPaymentSummary("cart_1", {
        type: "card",
        brand: "visa",
        last4: "4242",
      })
      const { rerender } = render(ui(makeCart(pendingStripe), { confirmed: true }))
      rerender(ui(makeCart({ total: 75 }), { confirmed: true }))
      expect(screen.getByTestId("payment-details-summary")).toHaveTextContent(
        "4242"
      )
    })
  })
})
