import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { CheckoutPaymentProvider } from "../payment-wrapper/checkout-payment-context"
import PaymentButton from "./index"

const US = "pp_stripe_stripe"
const MANUAL = "pp_system_default"

const mocks = vi.hoisted(() => ({
  elements: { submit: vi.fn() } as { submit: ReturnType<typeof vi.fn> },
  stripe: { confirmPayment: vi.fn() } as { confirmPayment: ReturnType<typeof vi.fn> },
  getPendingPaymentClientSecret: vi.fn(),
  initiatePaymentSession: vi.fn(),
  placeOrder: vi.fn(),
  initiateSubscriptionPaymentSession: vi.fn(),
  placeSubscriptionOrder: vi.fn(),
  placeMixedSubscriptionOrder: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useParams: () => ({ countryCode: "us" }),
}))
vi.mock("@stripe/react-stripe-js", () => ({
  useStripe: () => mocks.stripe,
  useElements: () => mocks.elements,
}))
vi.mock("@lib/data/cart", () => ({
  getPendingPaymentClientSecret: mocks.getPendingPaymentClientSecret,
  initiatePaymentSession: mocks.initiatePaymentSession,
  placeOrder: mocks.placeOrder,
}))
vi.mock("@lib/data/subscriptions", () => ({
  initiateSubscriptionPaymentSession: mocks.initiateSubscriptionPaymentSession,
  placeSubscriptionOrder: mocks.placeSubscriptionOrder,
  placeMixedSubscriptionOrder: mocks.placeMixedSubscriptionOrder,
}))

const makeCart = (over: Record<string, unknown> = {}) =>
  ({
    id: "cart_1",
    email: "a@b.co",
    total: 112.5,
    items: [],
    shipping_address: { id: "a" },
    billing_address: {
      first_name: "Mei",
      last_name: "Lin",
      address_1: "1 Main",
      city: "Calgary",
      country_code: "ca",
      postal_code: "T2P",
    },
    shipping_methods: [{ id: "sm_1" }],
    payment_collection: { payment_sessions: [] },
    ...over,
  }) as never

const renderButton = (cart = makeCart(), provider = US) =>
  render(
    <CheckoutPaymentProvider initialProviderId={provider}>
      <PaymentButton cart={cart} data-testid="submit-order-button" />
    </CheckoutPaymentProvider>
  )

const click = () => fireEvent.click(screen.getByTestId("submit-order-button"))

describe("PaymentButton (Stripe, deferred intent)", () => {
  beforeEach(() => {
    Object.values(mocks).forEach((m) => {
      if (typeof m === "function" && "mockReset" in m) m.mockReset()
    })
    mocks.elements.submit = vi.fn().mockResolvedValue({})
    mocks.stripe.confirmPayment = vi
      .fn()
      .mockResolvedValue({ paymentIntent: { status: "succeeded" } })
    mocks.getPendingPaymentClientSecret.mockResolvedValue("pi_1_secret_a")
    mocks.initiatePaymentSession.mockResolvedValue({})
    mocks.initiateSubscriptionPaymentSession.mockResolvedValue({ ok: true })
    mocks.placeOrder.mockResolvedValue(undefined)
    mocks.placeSubscriptionOrder.mockResolvedValue({ ok: false, error: null })
    mocks.placeMixedSubscriptionOrder.mockResolvedValue({ ok: false, error: null })
  })

  it("stops and shows the error when elements.submit fails", async () => {
    mocks.elements.submit.mockResolvedValue({
      error: { message: "Your card number is incomplete." },
    })
    renderButton()
    click()

    expect(
      await screen.findByTestId("stripe-payment-error-message")
    ).toHaveTextContent("Your card number is incomplete.")
    expect(mocks.getPendingPaymentClientSecret).not.toHaveBeenCalled()
    expect(mocks.stripe.confirmPayment).not.toHaveBeenCalled()
    expect(screen.getByTestId("submit-order-button")).not.toBeDisabled()
  })

  it("creates a session when none is pending and confirms with its client secret", async () => {
    mocks.getPendingPaymentClientSecret
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce("pi_new_secret_z")
    const cart = makeCart()
    renderButton(cart)
    click()

    await waitFor(() => expect(mocks.stripe.confirmPayment).toHaveBeenCalled())
    expect(mocks.initiatePaymentSession).toHaveBeenCalledTimes(1)
    expect(mocks.initiatePaymentSession).toHaveBeenCalledWith(cart, {
      provider_id: US,
    })
    const args = mocks.stripe.confirmPayment.mock.calls[0][0]
    expect(args.clientSecret).toBe("pi_new_secret_z")
    expect(args.elements).toBe(mocks.elements)
    expect(args.redirect).toBe("if_required")
    expect(args.confirmParams.return_url).toContain(
      "/api/payment-return?cart_id=cart_1&country_code=us"
    )
    expect(args.confirmParams.payment_method_data.billing_details.email).toBe(
      "a@b.co"
    )
    expect(mocks.elements.submit.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.stripe.confirmPayment.mock.invocationCallOrder[0]
    )
  })

  it("reuses a valid pending session instead of creating another", async () => {
    renderButton()
    click()

    await waitFor(() => expect(mocks.stripe.confirmPayment).toHaveBeenCalled())
    expect(mocks.getPendingPaymentClientSecret).toHaveBeenCalledWith(
      "cart_1",
      US,
      { requireSavedCard: false }
    )
    expect(mocks.initiatePaymentSession).not.toHaveBeenCalled()
    expect(mocks.stripe.confirmPayment.mock.calls[0][0].clientSecret).toBe(
      "pi_1_secret_a"
    )
  })

  it("starts subscription carts through initiateSubscriptionPaymentSession", async () => {
    mocks.getPendingPaymentClientSecret
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce("pi_sub_secret")
    const cart = makeCart({
      items: [{ id: "li", metadata: { is_subscription: true } }],
    })
    render(
      <CheckoutPaymentProvider initialProviderId={US}>
        <PaymentButton
          cart={cart}
          subscriptionAcknowledged
          data-testid="submit-order-button"
        />
      </CheckoutPaymentProvider>
    )
    click()

    await waitFor(() => expect(mocks.stripe.confirmPayment).toHaveBeenCalled())
    expect(mocks.getPendingPaymentClientSecret.mock.calls[0]).toEqual([
      "cart_1",
      US,
      { requireSavedCard: true },
    ])
    expect(mocks.initiateSubscriptionPaymentSession).toHaveBeenCalledWith(
      cart,
      US
    )
    expect(mocks.initiatePaymentSession).not.toHaveBeenCalled()
    expect(mocks.stripe.confirmPayment.mock.calls[0][0].clientSecret).toBe(
      "pi_sub_secret"
    )
  })

  it("completes a mixed cart through the mixed route", async () => {
    vi.stubEnv("NEXT_PUBLIC_MIXED_SUBSCRIPTION_CHECKOUT_ENABLED", "true")
    try {
      const cart = makeCart({
        items: [
          { id: "li_1", metadata: { is_subscription: true } },
          { id: "li_2", metadata: { is_subscription: true } },
          { id: "li_plain", metadata: null },
        ],
      })
      render(
        <CheckoutPaymentProvider initialProviderId={US}>
          <PaymentButton
            cart={cart}
            subscriptionAcknowledged
            data-testid="submit-order-button"
          />
        </CheckoutPaymentProvider>
      )
      click()

      await waitFor(() =>
        expect(mocks.placeMixedSubscriptionOrder).toHaveBeenCalledWith(
          "cart_1"
        )
      )
      expect(mocks.placeSubscriptionOrder).not.toHaveBeenCalled()
      expect(mocks.stripe.confirmPayment).toHaveBeenCalled()
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it("shows a session start failure and does not confirm", async () => {    mocks.getPendingPaymentClientSecret.mockResolvedValue(null)
    mocks.initiateSubscriptionPaymentSession.mockResolvedValue({
      ok: false,
      error: "Not eligible",
    })
    const cart = makeCart({
      items: [{ id: "li", metadata: { is_subscription: true } }],
    })
    render(
      <CheckoutPaymentProvider initialProviderId={US}>
        <PaymentButton
          cart={cart}
          subscriptionAcknowledged
          data-testid="submit-order-button"
        />
      </CheckoutPaymentProvider>
    )
    click()

    expect(
      await screen.findByTestId("stripe-payment-error-message")
    ).toHaveTextContent("Not eligible")
    expect(mocks.stripe.confirmPayment).not.toHaveBeenCalled()
    expect(screen.getByTestId("submit-order-button")).not.toBeDisabled()
  })

  it("shows an error when no session could be obtained", async () => {
    mocks.getPendingPaymentClientSecret.mockResolvedValue(null)
    renderButton()
    click()

    expect(
      await screen.findByTestId("stripe-payment-error-message")
    ).toHaveTextContent(/could not start the payment/i)
    expect(mocks.stripe.confirmPayment).not.toHaveBeenCalled()
  })

  it("completes the checkout after a successful confirmation", async () => {
    renderButton()
    click()

    await waitFor(() => expect(mocks.placeOrder).toHaveBeenCalledTimes(1))
  })

  it("completes the checkout when the error carries a captured intent", async () => {
    mocks.stripe.confirmPayment.mockResolvedValue({
      error: { message: "x", payment_intent: { status: "requires_capture" } },
    })
    renderButton()
    click()

    await waitFor(() => expect(mocks.placeOrder).toHaveBeenCalledTimes(1))
  })

  it("shows a confirmation error and re-enables the button", async () => {
    mocks.stripe.confirmPayment.mockResolvedValue({
      error: { message: "Your card was declined." },
    })
    renderButton()
    click()

    expect(
      await screen.findByTestId("stripe-payment-error-message")
    ).toHaveTextContent("Your card was declined.")
    expect(mocks.placeOrder).not.toHaveBeenCalled()
    expect(screen.getByTestId("submit-order-button")).not.toBeDisabled()
  })

  it("shows the session expired text when a server action is stale", async () => {
    mocks.getPendingPaymentClientSecret.mockRejectedValue(
      new Error(
        'Server Action "700c93f9f8" was not found on the server. Read more: https://nextjs.org/docs/messages/failed-to-find-server-action'
      )
    )
    renderButton()
    click()

    expect(
      await screen.findByTestId("stripe-payment-error-message")
    ).toHaveTextContent("Your session has expired. Refresh the page to continue.")
    expect(screen.getByTestId("submit-order-button")).not.toBeDisabled()
  })

  it("shows the session expired text when placeOrder is a stale action", async () => {
    mocks.placeOrder.mockRejectedValue(
      new Error('Server Action "700c93f9f8" was not found on the server.')
    )
    renderButton()
    click()

    expect(
      await screen.findByTestId("stripe-payment-error-message")
    ).toHaveTextContent("Your session has expired. Refresh the page to continue.")
  })

  it("picks the button from the selected provider, not the first session", async () => {
    const cart = makeCart({
      payment_collection: {
        payment_sessions: [
          { id: "s_manual", provider_id: MANUAL, status: "pending" },
        ],
      },
    })
    renderButton(cart, US)
    click()

    await waitFor(() => expect(mocks.elements.submit).toHaveBeenCalled())
  })

  it("places a manual order without touching Stripe", async () => {
    renderButton(makeCart(), MANUAL)
    click()

    await waitFor(() => expect(mocks.placeOrder).toHaveBeenCalledTimes(1))
    expect(mocks.elements.submit).not.toHaveBeenCalled()
  })

  it("asks to select a method when none is chosen", () => {
    renderButton(makeCart(), "")
    expect(screen.getByText("Select a payment method")).toBeTruthy()
  })
})
