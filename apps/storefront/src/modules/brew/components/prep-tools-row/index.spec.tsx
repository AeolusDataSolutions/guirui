import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import PrepToolsRow from "./index"

describe("PrepToolsRow", () => {
  it("shows the label, sentence and set link", () => {
    render(<PrepToolsRow />)
    expect(screen.getByText("What you need")).toBeInTheDocument()
    expect(
      screen.getByText(
        "A fine sieve, a bamboo whisk (chasen) and a wide bowl (chawan)."
      )
    ).toBeInTheDocument()
    const link = screen.getByRole("link", { name: "Ritual Preparation Set" })
    expect(link).toHaveAttribute("href", "/us/products/ritual-preparation-set")
    expect(screen.queryByRole("link", { name: "Bamboo Whisk" })).not.toBeInTheDocument()
  })

  it("renders the 56px thumbnail", () => {
    render(<PrepToolsRow />)
    const img = screen.getByAltText("")
    expect(img).toHaveAttribute("src", "/images/products/ritual-preparation-set-cutout.webp")
  })
})
