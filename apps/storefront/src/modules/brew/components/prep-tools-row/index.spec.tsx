import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import PrepToolsRow from "./index"

describe("PrepToolsRow", () => {
  it("shows the label, sentence and shop link", () => {
    render(<PrepToolsRow />)
    expect(screen.getByText("What you need")).toBeInTheDocument()
    expect(
      screen.getByText(
        "A fine sieve, a bamboo whisk (chasen) and a wide bowl (chawan)."
      )
    ).toBeInTheDocument()
    const link = screen.getByRole("link", { name: "Shop the Whisk & Bowl Set" })
    expect(link).toHaveAttribute("href", "/us/products/whisk-and-bowl-set")
  })

  it("renders the 56px thumbnail", () => {
    render(<PrepToolsRow />)
    const img = screen.getByAltText("The Guirui whisk and bowl set")
    expect(img).toHaveAttribute("src", "/images/products/whisk-and-bowl-1.webp")
  })
})
