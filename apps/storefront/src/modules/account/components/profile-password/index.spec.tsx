import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { HttpTypes } from "@medusajs/types"

const mockRequestPasswordReset = vi.fn()

vi.mock("@lib/data/password-reset", () => ({
  requestPasswordReset: (...args: unknown[]) => mockRequestPasswordReset(...args),
}))
vi.mock("next/navigation", () => ({
  useParams: () => ({ countryCode: "ca" }),
}))

import ProfilePassword from "./index"

const customer = {
  id: "cus_1",
  email: "tea@example.com",
} as unknown as HttpTypes.StoreCustomer

describe("ProfilePassword", () => {
  beforeEach(() => {
    mockRequestPasswordReset.mockReset()
  })

  it("renders the customer email and sends a password reset link", async () => {
    mockRequestPasswordReset.mockResolvedValue({ state: "sent" })
    render(<ProfilePassword customer={customer} />)

    expect(screen.getByTestId("current-info")).toHaveTextContent("tea@example.com")
    fireEvent.click(screen.getByTestId("send-password-reset-button"))

    await waitFor(() => {
      expect(screen.getByTestId("password-reset-sent")).toHaveTextContent(
        "tea@example.com"
      )
    })

    const [, formData] = mockRequestPasswordReset.mock.calls[0] as [unknown, FormData]
    expect(formData.get("email")).toBe("tea@example.com")
    expect(formData.get("country_code")).toBe("ca")
  })

  it("shows an error banner when the reset request returns an error", async () => {
    mockRequestPasswordReset.mockResolvedValue({
      state: "error",
      error: "Enter a valid email address.",
    })
    render(<ProfilePassword customer={customer} />)

    fireEvent.click(screen.getByTestId("send-password-reset-button"))

    await waitFor(() => {
      expect(screen.getByTestId("password-reset-error")).toHaveTextContent(
        "Enter a valid email address."
      )
    })
  })
})
