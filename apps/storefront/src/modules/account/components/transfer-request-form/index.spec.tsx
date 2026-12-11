import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const createTransferRequest = vi.fn()

vi.mock("@lib/data/orders", () => ({
  createTransferRequest: (...a: unknown[]) => createTransferRequest(...a),
}))
vi.mock("@modules/checkout/components/submit-button", () => ({
  SubmitButton: ({ children }: { children: React.ReactNode }) => (
    <button type="submit">{children}</button>
  ),
}))

import TransferRequestForm from "./index"

beforeEach(() => {
  vi.clearAllMocks()
})

describe("TransferRequestForm", () => {
  it("asks only for the order number and names the account email", () => {
    render(<TransferRequestForm accountEmail="me@example.com" />)

    expect(screen.getByPlaceholderText("e.g. GR-7K3M9Q")).toHaveAttribute("name", "order_code")
    expect(screen.queryByLabelText("Email used at checkout")).not.toBeInTheDocument()
    expect(document.querySelector('input[name="email"]')).toBeNull()
    expect(screen.getByText(/placed with me@example\.com/)).toBeInTheDocument()
  })

  it("tells the shopper where the confirmation link went", async () => {
    createTransferRequest.mockResolvedValue({ success: true, error: null, email: "me@example.com" })
    render(<TransferRequestForm accountEmail="me@example.com" />)

    await userEvent.type(screen.getByPlaceholderText("e.g. GR-7K3M9Q"), "GR-7K3M9Q")
    await userEvent.click(screen.getByRole("button", { name: "Request transfer" }))

    expect(
      await screen.findByText("Check me@example.com for a link to confirm the transfer.")
    ).toBeInTheDocument()
  })

  it("shows the friendly error from the backend", async () => {
    const message = "We couldn't find an order with that number under your account email."
    createTransferRequest.mockResolvedValue({ success: false, error: message, email: null })
    render(<TransferRequestForm accountEmail="me@example.com" />)

    await userEvent.type(screen.getByPlaceholderText("e.g. GR-7K3M9Q"), "GR-7K3M9Q")
    await userEvent.click(screen.getByRole("button", { name: "Request transfer" }))

    expect(await screen.findByRole("alert")).toHaveTextContent(message)
  })
})
