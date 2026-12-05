import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { requestCode, verifyAccount, verifyCheckout, retryTransfer } = vi.hoisted(
  () => ({
    requestCode: vi.fn(),
    verifyAccount: vi.fn(),
    verifyCheckout: vi.fn(),
    retryTransfer: vi.fn(),
  })
)

vi.mock("@lib/data/subscription-sign-in", () => ({
  requestSubscriptionSignInCode: requestCode,
  verifySubscriptionSignInForAccount: verifyAccount,
  verifySubscriptionSignInForCheckout: verifyCheckout,
  retrySubscriptionCheckoutCartTransfer: retryTransfer,
}))
vi.mock("@modules/account/templates/login-template", () => ({
  default: () => <div data-testid="login-template" />,
}))
vi.mock("next/navigation", () => ({ useParams: () => ({ countryCode: "ca" }) }))

import {
  CODE_SENT_MESSAGE,
  TRANSFER_FAILED_MESSAGE,
} from "@lib/util/subscription-sign-in"
import SubscriptionSignIn from "./index"

const codeSent = {
  state: "code_sent" as const,
  email: "aya@example.com",
}

beforeEach(() => {
  vi.resetAllMocks()
  // A real action returns a fresh object, so a resend re-runs the status effect.
  requestCode.mockImplementation(async () => ({ ...codeSent }))
  verifyAccount.mockResolvedValue(null)
  verifyCheckout.mockResolvedValue(null)
  retryTransfer.mockResolvedValue(null)
})

describe("passwordless subscription sign-in form", () => {
  it("can retry a cart transfer after checkout rerenders with a signed-in customer", async () => {
    const user = userEvent.setup()
    render(
      <SubscriptionSignIn
        mode="checkout"
        countryCode="ca"
        destination="/ca/checkout?step=payment"
        defaultEmail="aya@example.com"
        cartTransferPending
      />
    )

    expect(screen.getByRole("alert")).toHaveTextContent(TRANSFER_FAILED_MESSAGE)
    expect(screen.queryByTestId("subscription-sign-in-email")).toBeNull()
    await user.click(screen.getByRole("button", { name: "Try again" }))
    await waitFor(() => expect(retryTransfer).toHaveBeenCalledTimes(1))
    expect(retryTransfer.mock.calls[0][1].get("destination")).toBe("/ca/checkout?step=payment")
  })

  it("uses email and one-time-code autocomplete and submits a six-digit code", async () => {
    const user = userEvent.setup()
    render(
      <SubscriptionSignIn
        mode="account"
        countryCode="ca"
        destination="/ca/account/subscriptions/sub_123"
      />
    )

    const email = screen.getByTestId("subscription-sign-in-email")
    expect(email).toHaveAttribute("autocomplete", "email")
    expect(document.querySelector('input[type="password"]')).toBeNull()

    await user.type(email, "aya@example.com")
    await user.click(screen.getByRole("button", { name: "Email me a code" }))

    const status = await screen.findByRole("status")
    await waitFor(() => expect(status).toHaveTextContent(CODE_SENT_MESSAGE))
    expect(requestCode).toHaveBeenCalledTimes(1)
    expect(
      (requestCode.mock.calls[0][1] as FormData).get("email")
    ).toBe("aya@example.com")
    expect(
      (requestCode.mock.calls[0][1] as FormData).get("destination")
    ).toBe("/ca/account/subscriptions/sub_123")

    const code = screen.getByTestId("subscription-sign-in-code")
    expect(code).toHaveAttribute("autocomplete", "one-time-code")
    expect(code).toHaveAttribute("inputmode", "numeric")
    expect(code).toHaveAttribute("pattern", "[0-9]{6}")
    expect(code).toHaveAttribute("maxlength", "6")
    expect(code).toHaveAttribute("type", "text")
    expect(document.querySelector('input[type="password"]')).toBeNull()

    await user.type(code, "123456")
    await user.click(screen.getByRole("button", { name: "Verify and continue" }))

    await waitFor(() => expect(verifyAccount).toHaveBeenCalledTimes(1))
    const submitted = verifyAccount.mock.calls[0][1] as FormData
    expect(submitted.get("email")).toBe("aya@example.com")
    expect(submitted.get("code")).toBe("123456")
    expect(submitted.get("country_code")).toBe("ca")
    expect(submitted.get("destination")).toBe(
      "/ca/account/subscriptions/sub_123"
    )
    expect(verifyCheckout).not.toHaveBeenCalled()
  })

  it("resends a code and announces the new status without showing a password field", async () => {
    const user = userEvent.setup()
    render(
      <SubscriptionSignIn
        mode="account"
        countryCode="us"
        destination="/us/account/subscriptions"
      />
    )

    await user.type(screen.getByTestId("subscription-sign-in-email"), "aya@example.com")
    await user.click(screen.getByRole("button", { name: "Email me a code" }))
    await waitFor(() => expect(requestCode).toHaveBeenCalledTimes(1))

    await user.click(screen.getByRole("button", { name: "Resend code" }))

    await waitFor(() => expect(requestCode).toHaveBeenCalledTimes(2))
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        `${CODE_SENT_MESSAGE} Use the most recent code in your inbox.`
      )
    )
    expect(document.querySelector('input[type="password"]')).toBeNull()
  })

  it("shows a distinct transfer failure and offers a retry without another code", async () => {
    const user = userEvent.setup()
    verifyCheckout.mockResolvedValue({
      state: "transfer_failed",
      error: TRANSFER_FAILED_MESSAGE,
      email: "aya@example.com",
      destination: "/us/checkout",
    })
    retryTransfer.mockResolvedValue({
      state: "transfer_failed",
      error: TRANSFER_FAILED_MESSAGE,
      email: "aya@example.com",
      destination: "/us/checkout",
    })

    render(
      <SubscriptionSignIn
        mode="checkout"
        countryCode="us"
        destination="/us/checkout"
      />
    )

    await user.type(screen.getByTestId("subscription-sign-in-email"), "aya@example.com")
    await user.click(screen.getByRole("button", { name: "Email me a code" }))
    await user.type(await screen.findByTestId("subscription-sign-in-code"), "123456")
    await user.click(screen.getByRole("button", { name: "Verify and continue" }))

    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent("You're signed in, but we couldn't attach your cart")
    expect(alert).toHaveTextContent("Your cart is still saved")
    expect(verifyCheckout).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId("subscription-sign-in-code")).toBeNull()

    await user.click(screen.getByRole("button", { name: "Try again" }))

    await waitFor(() => expect(retryTransfer).toHaveBeenCalledTimes(1))
    const retryData = retryTransfer.mock.calls[0][1] as FormData
    expect(retryData.get("destination")).toBe("/us/checkout")
    expect(retryData.get("code")).toBeNull()
    expect(screen.getByRole("alert")).toHaveTextContent(
      "You're signed in, but we couldn't attach your cart"
    )
  })

  it("keeps ordinary password sign-in and registration available", async () => {
    const user = userEvent.setup()
    render(
      <SubscriptionSignIn
        mode="checkout"
        countryCode="us"
        destination="/us/checkout"
      />
    )

    expect(document.querySelector('input[type="password"]')).toBeNull()
    await user.click(
      screen.getByRole("button", { name: "Use password sign-in instead" })
    )
    expect(screen.getByTestId("login-template")).toBeInTheDocument()

    await user.click(
      screen.getByRole("button", { name: "Use a six-digit email code instead" })
    )
    expect(screen.getByTestId("subscription-sign-in-email")).toBeInTheDocument()
  })
})
