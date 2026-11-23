import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { PREP_METHODS } from "@lib/preparation"
import BrewSteps from "./brew-steps"

const steps = PREP_METHODS.usucha.steps

describe("BrewSteps", () => {
  it("renders the three usucha steps in order", () => {
    const { container } = render(<BrewSteps />)
    const items = container.querySelectorAll("ol > li")
    expect(items).toHaveLength(3)
    expect(screen.getByText("Sift")).toBeInTheDocument()
    expect(screen.getByText("Pour")).toBeInTheDocument()
    expect(screen.getByText("Whisk")).toBeInTheDocument()
    expect(screen.getByText("01")).toBeInTheDocument()
    expect(screen.getByText("03")).toBeInTheDocument()
  })

  it("renders one illustration per step with the registry alt text", () => {
    render(<BrewSteps />)
    const imgs = screen.getAllByRole("img")
    expect(imgs).toHaveLength(3)
    steps.forEach((step, i) => {
      expect(imgs[i]).toHaveAttribute("alt", step.illustration!.alt)
      expect(imgs[i]).toHaveAttribute("sizes")
    })
  })

  it("shows the measured amounts from the registry", () => {
    render(<BrewSteps />)
    expect(screen.getByText(/^2 g/)).toBeInTheDocument()
    expect(screen.getByText("70 ml water")).toBeInTheDocument()
    expect(screen.getByText(/75°C/)).toBeInTheDocument()
  })

  it("keeps the heading and links to the brew hub", () => {
    render(<BrewSteps />)
    expect(screen.getByText("Brew in 60 seconds")).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: /Lattes, koicha and more/ })
    ).toHaveAttribute("href", expect.stringMatching(/\/brew$/))
  })
})
