import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import TinUnfold from "./index"

const REFILL_LINKS = [
  {
    handle: "ceremonial-matcha",
    title: "Ceremonial Matcha",
    href: "/products/ceremonial-matcha?v_id=var_refill",
  },
  {
    handle: "roasted-hojicha",
    title: "Roasted Hojicha",
    href: "/products/roasted-hojicha?v_id=var_refill",
  },
]

describe("TinUnfold", () => {
  it("renders the compact 6-layer unfold and refill links without the PDP spec list", () => {
    const { container } = render(<TinUnfold refillLinks={REFILL_LINKS} />)

    expect(screen.getByTestId("lineup-refills")).toBeInTheDocument()
    expect(screen.getByText("Keep the tin, refill the tea")).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: "Shop Ceremonial Matcha refill" })
    ).toHaveAttribute("href", "/us/products/ceremonial-matcha?v_id=var_refill")
    expect(
      screen.getByRole("link", { name: "Shop Roasted Hojicha refill" })
    ).toHaveAttribute("href", "/us/products/roasted-hojicha?v_id=var_refill")
    expect(screen.queryByText("Slips down over the collar.")).not.toBeInTheDocument()
    expect(container.querySelectorAll("img")).toHaveLength(6)
  })
})
