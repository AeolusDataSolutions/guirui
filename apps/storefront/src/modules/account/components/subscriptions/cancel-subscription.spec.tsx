import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { cancel } = vi.hoisted(() => ({ cancel: vi.fn() }))
vi.mock("@lib/data/subscriptions", () => ({ cancelSubscription: cancel, pauseSubscription: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
import CancelSubscription from "./cancel-subscription"

describe("cancel subscription", () => {
  beforeEach(() => vi.resetAllMocks())
  it("reports the confirmed result and never reports success on error", async () => {
    const user = userEvent.setup()
    const onCancelled = vi.fn()
    cancel.mockResolvedValueOnce({ status: "error", error: "Could not cancel", message: null })
      .mockResolvedValueOnce({ status: "success", error: null, message: "Your subscription is cancelled effective Dec 4, 2026." })
    render(<CancelSubscription subscriptionId="sub_1" canPause={false} onCancelled={onCancelled} />)
    await user.click(screen.getByRole("button", { name: "Cancel subscription" }))
    await user.click(screen.getByRole("button", { name: "Confirm cancellation" }))
    expect(await screen.findByText("Could not cancel")).toBeInTheDocument()
    expect(onCancelled).not.toHaveBeenCalled()
    await user.click(screen.getByRole("button", { name: "Confirm cancellation" }))
    await waitFor(() => expect(onCancelled).toHaveBeenCalledWith("Your subscription is cancelled effective Dec 4, 2026."))
  })
})
