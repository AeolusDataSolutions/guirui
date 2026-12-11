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
  it("asks for the order number and the checkout email, prefilled with the account email", () => {
    render(<TransferRequestForm defaultEmail="me@example.com" />)

    expect(screen.getByPlaceholderText("e.g. 9")).toHaveAttribute("name", "order_number")
    expect(screen.getByLabelText("Email used at checkout")).toHaveValue("me@example.com")
    expect(screen.queryByPlaceholderText("Order ID")).not.toBeInTheDocument()
  })

  it("tells the shopper where the confirmation link went", async () => {
    createTransferRequest.mockResolvedValue({ success: true, error: null, email: "me@example.com" })
    render(<TransferRequestForm defaultEmail="me@example.com" />)

    await userEvent.type(screen.getByPlaceholderText("e.g. 9"), "9")
    await userEvent.click(screen.getByRole("button", { name: "Request transfer" }))

    expect(
      await screen.findByText("Check me@example.com for a link to confirm the transfer.")
    ).toBeInTheDocument()
  })

  it("shows the friendly error from the backend", async () => {
    createTransferRequest.mockResolvedValue({
      success: false,
      error: "We couldn't find an order with that number and email.",
      email: null,
    })
    render(<TransferRequestForm />)

    await userEvent.type(screen.getByPlaceholderText("e.g. 9"), "9")
    await userEvent.type(screen.getByLabelText("Email used at checkout"), "a@example.com")
    await userEvent.click(screen.getByRole("button", { name: "Request transfer" }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't find an order with that number and email."
    )
  })
})
