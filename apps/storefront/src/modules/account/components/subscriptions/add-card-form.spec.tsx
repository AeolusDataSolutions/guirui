import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  start: vi.fn(),
  select: vi.fn(),
  stripe: { confirmSetup: vi.fn(), retrieveSetupIntent: vi.fn() },
}))

vi.mock("@lib/data/subscriptions", () => ({
  startSubscriptionCardSetup: mocks.start,
  selectPaymentMethod: mocks.select,
}))
vi.mock("@lib/stripe", () => ({
  stripeForProvider: () => ({ key: "pk_test", promise: Promise.resolve(mocks.stripe) }),
  STRIPE_APPEARANCE: {},
}))
vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  PaymentElement: () => <div data-testid="payment-element" />,
  useStripe: () => mocks.stripe,
  useElements: () => ({}),
}))
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

import AddCardForm from "./add-card-form"

const CA = "pp_stripe_stripe-ca"

beforeEach(() => {
  vi.clearAllMocks()
  window.history.replaceState({}, "", "/account/subscriptions/sub_1")
  mocks.start.mockResolvedValue({ ok: true, clientSecret: "seti_1_secret_x", providerId: CA })
  mocks.select.mockResolvedValue({ status: "success", message: "Your renewals will use this card.", error: null })
})

describe("AddCardForm", () => {
  it("saves a confirmed card and applies it to the subscription", async () => {
    mocks.stripe.confirmSetup.mockResolvedValue({ setupIntent: { status: "succeeded", payment_method: "pm_new" } })
    render(<AddCardForm subscriptionId="sub_1" providerId={CA} />)

    fireEvent.click(screen.getByRole("button", { name: "Add a card" }))
    fireEvent.click(await screen.findByRole("button", { name: "Save card" }))

    await waitFor(() => expect(mocks.select).toHaveBeenCalledTimes(1))
    const form = mocks.select.mock.calls[0][1] as FormData
    expect(form.get("subscription_id")).toBe("sub_1")
    expect(form.get("payment_method_id")).toBe("pm_new")
    expect(form.get("provider_id")).toBe(CA)
    expect(await screen.findByText("Your renewals will use this card.")).toBeInTheDocument()
  })

  it("does not apply a card that Stripe did not confirm", async () => {
    mocks.stripe.confirmSetup.mockResolvedValue({ error: { message: "Your card was declined." } })
    render(<AddCardForm subscriptionId="sub_1" providerId={CA} />)

    fireEvent.click(screen.getByRole("button", { name: "Add a card" }))
    fireEvent.click(await screen.findByRole("button", { name: "Save card" }))

    expect(await screen.findByText("Your card was declined.")).toBeInTheDocument()
    expect(mocks.select).not.toHaveBeenCalled()
  })

  it("applies the card when the bank sends the buyer back for this subscription", async () => {
    window.history.replaceState(
      {},
      "",
      "/account/subscriptions/sub_1?card_for=sub_1&setup_intent_client_secret=seti_1_secret_x"
    )
    mocks.stripe.retrieveSetupIntent.mockResolvedValue({ setupIntent: { status: "succeeded", payment_method: "pm_back" } })

    render(<AddCardForm subscriptionId="sub_1" providerId={CA} />)

    await waitFor(() => expect(mocks.select).toHaveBeenCalledTimes(1))
    expect(mocks.stripe.retrieveSetupIntent).toHaveBeenCalledWith("seti_1_secret_x")
    expect((mocks.select.mock.calls[0][1] as FormData).get("payment_method_id")).toBe("pm_back")
    expect(window.location.search).toBe("")
  })

  it("says so when the bank sends the buyer back and the card was not saved", async () => {
    window.history.replaceState(
      {},
      "",
      "/account/subscriptions/sub_1?card_for=sub_1&setup_intent_client_secret=seti_1_secret_x"
    )
    mocks.stripe.retrieveSetupIntent.mockResolvedValue({ setupIntent: { status: "requires_payment_method" } })

    render(<AddCardForm subscriptionId="sub_1" providerId={CA} />)

    expect(await screen.findByRole("alert")).toHaveTextContent("Your card was not saved. Try again.")
    expect(mocks.select).not.toHaveBeenCalled()
  })

  it("refuses a card form from a different Stripe account than the subscription's", async () => {
    mocks.start.mockResolvedValue({ ok: true, clientSecret: "seti_1_secret_x", providerId: "pp_stripe_stripe" })
    render(<AddCardForm subscriptionId="sub_1" providerId={CA} />)

    fireEvent.click(screen.getByRole("button", { name: "Add a card" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("This card form does not match")
    expect(screen.queryByTestId("payment-element")).not.toBeInTheDocument()
    expect(mocks.select).not.toHaveBeenCalled()
  })
})
