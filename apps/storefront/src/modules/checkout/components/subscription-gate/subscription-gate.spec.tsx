import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

vi.mock("@modules/account/templates/login-template", () => ({
  default: () => <div data-testid="login-template" />,
}))
vi.mock("@modules/account/components/subscription-sign-in", () => ({
  default: ({
    mode,
    countryCode,
    destination,
    defaultEmail,
    cartTransferPending,
  }: {
    mode: string
    countryCode: string
    destination: string
    defaultEmail?: string
    cartTransferPending?: boolean
  }) => (
    <div
      data-testid="passwordless-form"
      data-mode={mode}
      data-country={countryCode}
      data-destination={destination}
      data-email={defaultEmail ?? ""}
      data-transfer-pending={cartTransferPending ? "true" : "false"}
    />
  ),
}))

import SubscriptionGate from "./index"

describe("subscription checkout gate", () => {
  it("keeps the ordinary login and registration view when the flag is off", () => {
    render(
      <SubscriptionGate
        enabled={false}
        countryCode="ca"
        destination="/ca/checkout"
      />
    )

    expect(screen.getByTestId("login-template")).toBeInTheDocument()
    expect(screen.queryByTestId("passwordless-form")).not.toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Sign in to subscribe" })).toBeInTheDocument()
  })

  it("renders the passwordless form with the checkout destination and cart email when enabled", () => {
    render(
      <SubscriptionGate
        enabled
        countryCode="ca"
        destination="/ca/checkout?step=payment"
        defaultEmail="aya@example.com"
      />
    )

    const form = screen.getByTestId("passwordless-form")
    expect(form).toHaveAttribute("data-mode", "checkout")
    expect(form).toHaveAttribute("data-country", "ca")
    expect(form).toHaveAttribute("data-destination", "/ca/checkout?step=payment")
    expect(form).toHaveAttribute("data-email", "aya@example.com")
    expect(form).toHaveAttribute("data-transfer-pending", "false")
    expect(screen.queryByTestId("login-template")).not.toBeInTheDocument()
  })

  it("hands a signed-in cart-transfer retry to the passwordless form without the sign-in copy", () => {
    render(
      <SubscriptionGate
        enabled
        countryCode="ca"
        destination="/ca/checkout"
        cartTransferPending
      />
    )

    expect(
      screen.getByRole("heading", { name: "Continue subscription checkout" })
    ).toBeInTheDocument()
    expect(screen.queryByText(/Verify your email to continue/)).not.toBeInTheDocument()
    expect(screen.getByTestId("passwordless-form")).toHaveAttribute(
      "data-transfer-pending",
      "true"
    )
  })
})
