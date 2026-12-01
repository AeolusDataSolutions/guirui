import { updateRegion } from "@lib/data/cart"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import RegionSwitch from "."

vi.mock("@lib/data/cart", () => ({ updateRegion: vi.fn() }))
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useParams: () => ({ countryCode: "us" }),
  usePathname: () => "/us/products/ceremonial-matcha",
}))

const options = [
  { code: "us", label: "United States", currency: "USD" },
  { code: "ca", label: "Canada", currency: "CAD" },
]

describe("RegionSwitch", () => {
  beforeEach(() => {
    vi.mocked(updateRegion).mockReset()
  })

  it("marks the current country and switches while keeping the page", async () => {
    render(<RegionSwitch options={options} />)
    expect(screen.getByRole("button", { name: "United States (USD)" }))
      .toHaveAttribute("aria-pressed", "true")

    await userEvent.click(screen.getByRole("button", { name: "Canada (CAD)" }))
    expect(updateRegion).toHaveBeenCalledExactlyOnceWith("ca", "/products/ceremonial-matcha")
  })

  it("does nothing for the current country", async () => {
    render(<RegionSwitch options={options} />)
    await userEvent.click(screen.getByRole("button", { name: "United States (USD)" }))
    expect(updateRegion).not.toHaveBeenCalled()
  })

  it("shows an error when switching fails", async () => {
    vi.mocked(updateRegion).mockRejectedValue(new Error("offline"))
    render(<RegionSwitch options={options} />)
    await userEvent.click(screen.getByRole("button", { name: "Canada (CAD)" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("couldn't change the country")
  })

  it("is hidden when there is only one country", () => {
    render(<RegionSwitch options={options.slice(0, 1)} />)
    expect(screen.queryByTestId("region-switch")).not.toBeInTheDocument()
  })
})
