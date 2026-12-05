import { stripeForRegion } from "@lib/stripe"
import { fireEvent, render, screen } from "@testing-library/react"
import React from "react"
import { describe, expect, it, vi } from "vitest"
import AmbassadorOnboardingForm from "../index"

const onboardingOptionsLog: unknown[] = []

vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-elements">{children}</div>
  ),
  AddressElement: ({ options }: { options: unknown }) => {
    onboardingOptionsLog.push(options)
    return <div data-testid="mock-address-element" />
  },
}))

vi.mock("@lib/data/ambassador-onboarding", () => ({
  completeAmbassadorOnboarding: vi.fn(),
}))

vi.mock("@lib/stripe", () => ({
  STRIPE_APPEARANCE: {},
  stripeForRegion: vi.fn(() => null),
}))

describe("AmbassadorOnboardingForm", () => {
  it("renders prefilled code, payout email, manual address fallback when Stripe is unavailable, and terms checkbox", () => {
    render(
      <AmbassadorOnboardingForm
        token="tok_1"
        invite={{
          status: "ready",
          application: { name: "Mei Qi", email: "mei@example.com", country: "CA" },
          suggested_code: "MEI15",
          payout_method: "Interac e-Transfer",
          payout_threshold: "C$35",
        }}
      />
    )

    expect(screen.getByTestId("onboarding-code-input")).toHaveValue("MEI15")
    expect(screen.getByTestId("onboarding-payout-input")).toHaveValue("mei@example.com")
    expect(screen.getByTestId("onboarding-manual-address")).toBeInTheDocument()
    expect(screen.getByTestId("onboarding-terms-checkbox")).toBeRequired()

    fireEvent.change(screen.getByTestId("onboarding-code-input"), {
      target: { value: "mei qi 20" },
    })
    expect(screen.getByTestId("onboarding-code-input")).toHaveValue("MEIQI20")
  })

  it("renders the completed state with active code and copyable links", () => {
    render(
      <AmbassadorOnboardingForm
        token="tok_1"
        invite={{
          status: "completed",
          application: { name: "Mei Qi", email: "mei@example.com", country: "US" },
          ambassador: {
            code: "MEI15",
            payout_email: null,
            payout_to: "mei@example.com",
            share_links: [
              { country: "US", url: "https://guiruimatcha.com/us?ref=MEI15" },
              { country: "CA", url: "https://guiruimatcha.com/ca?ref=MEI15" },
            ],
          },
        }}
      />
    )

    expect(screen.getByTestId("ambassador-onboarding-complete")).toHaveTextContent("MEI15")
    expect(screen.getByText("https://guiruimatcha.com/us?ref=MEI15")).toBeInTheDocument()
    expect(screen.getByText("https://guiruimatcha.com/ca?ref=MEI15")).toBeInTheDocument()
  })

  it("keeps Stripe AddressElement options referentially stable when editing code or payout email", () => {
    onboardingOptionsLog.length = 0
    vi.mocked(stripeForRegion).mockReturnValueOnce(Promise.resolve({}) as never)

    render(
      <AmbassadorOnboardingForm
        token="tok_1"
        invite={{
          status: "ready",
          application: { name: "Mei Qi", email: "mei@example.com", country: "US" },
          suggested_code: "MEI15",
          payout_method: "PayPal",
          payout_threshold: "US$25",
        }}
      />
    )

    const initialOptions = onboardingOptionsLog[onboardingOptionsLog.length - 1]
    fireEvent.change(screen.getByTestId("onboarding-code-input"), {
      target: { value: "MEI20" },
    })
    fireEvent.change(screen.getByTestId("onboarding-payout-input"), {
      target: { value: "pay@example.com" },
    })

    expect(onboardingOptionsLog[onboardingOptionsLog.length - 1]).toBe(initialOptions)
  })
})
