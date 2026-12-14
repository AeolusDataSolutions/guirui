import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const push = vi.fn()
const acceptTransferRequest = vi.fn()
const declineTransferRequest = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  useParams: () => ({ countryCode: "ca" }),
}))

vi.mock("@lib/data/orders", () => ({
  acceptTransferRequest: (...args: unknown[]) => acceptTransferRequest(...args),
  declineTransferRequest: (...args: unknown[]) => declineTransferRequest(...args),
}))

import TransferActions from "./index"

describe("TransferActions", () => {
  beforeEach(() => {
    push.mockReset()
    acceptTransferRequest.mockReset()
    declineTransferRequest.mockReset()
  })

  it("opens the transferred order after accepting", async () => {
    acceptTransferRequest.mockResolvedValue({ success: true, error: null })
    render(<TransferActions id="order_1" token="tok" />)
    fireEvent.click(screen.getByRole("button", { name: "Add to my account" }))
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/ca/account/orders/details/order_1")
    )
    expect(acceptTransferRequest).toHaveBeenCalledWith("order_1", "tok")
  })

  it("shows the error and keeps the buttons when accepting fails", async () => {
    acceptTransferRequest.mockResolvedValue({ success: false, error: "Token expired" })
    render(<TransferActions id="order_1" token="tok" />)
    fireEvent.click(screen.getByRole("button", { name: "Add to my account" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("This link has expired or was already used.")
    expect(push).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: "Add to my account" })).toBeEnabled()
  })

  it("confirms a cancelled request", async () => {
    declineTransferRequest.mockResolvedValue({ success: true, error: null })
    render(<TransferActions id="order_1" token="tok" />)
    fireEvent.click(screen.getByRole("button", { name: "Cancel request" }))
    expect(await screen.findByRole("status")).toHaveTextContent("Request cancelled")
  })
})
