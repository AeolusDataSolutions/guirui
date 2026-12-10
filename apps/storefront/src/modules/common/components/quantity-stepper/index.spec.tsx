import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import QuantityStepper from "./index"

describe("QuantityStepper size", () => {
  it("defaults to the control height with w-11 buttons", () => {
    render(<QuantityStepper value={2} onChange={() => {}} />)
    const decrease = screen.getByRole("button", { name: "Decrease quantity" })
    expect(decrease.parentElement).toHaveClass("h-control")
    expect(decrease).toHaveClass("w-11")
    expect(screen.getByLabelText("Quantity")).toHaveClass("min-w-9", "text-sm")
  })

  it("renders a compact 32px stepper", () => {
    render(<QuantityStepper value={2} onChange={() => {}} size="compact" />)
    const decrease = screen.getByRole("button", { name: "Decrease quantity" })
    expect(decrease.parentElement).toHaveClass("h-8")
    expect(decrease.parentElement).not.toHaveClass("h-control")
    expect(decrease).toHaveClass("w-8")
    expect(screen.getByRole("button", { name: "Increase quantity" })).toHaveClass("w-8")
    expect(screen.getByLabelText("Quantity")).toHaveClass("min-w-7", "text-sm")
  })
})
