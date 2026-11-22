import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { PREP_ILLUSTRATIONS } from "@lib/preparation"
import BrewHero from "./index"

describe("BrewHero", () => {
  it("renders the painting with registry alt text", () => {
    render(<BrewHero />)
    expect(
      screen.getByRole("img", { name: PREP_ILLUSTRATIONS.hero.alt })
    ).toBeInTheDocument()
  })

  it("has a real h1 and the eyebrow", () => {
    render(<BrewHero />)
    expect(
      screen.getByRole("heading", { level: 1, name: "Sift. Pour. Whisk." })
    ).toBeInTheDocument()
    expect(screen.getByText("Brew")).toBeInTheDocument()
  })
})
