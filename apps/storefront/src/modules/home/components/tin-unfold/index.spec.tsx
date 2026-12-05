import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import TinUnfold from "./index"

const REFILL_LINKS = [
  {
    handle: "ceremonial-matcha",
    title: "Ceremonial Matcha",
    href: "/products/ceremonial-matcha-refill",
  },
  {
    handle: "roasted-hojicha",
    title: "Roasted Hojicha",
    href: "/products/roasted-hojicha-refill",
  },
]

describe("TinUnfold", () => {
  it("renders the 6-layer unfold fallback and refill links when frameCount is 0", () => {
    const { container } = render(<TinUnfold refillLinks={REFILL_LINKS} frameCount={0} />)

    expect(screen.getByTestId("lineup-refills")).toBeInTheDocument()
    expect(screen.getByText("Keep the tin, refill the tea")).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: "Shop Ceremonial Matcha refill" })
    ).toHaveAttribute("href", "/us/products/ceremonial-matcha-refill")
    expect(
      screen.getByRole("link", { name: "Shop Roasted Hojicha refill" })
    ).toHaveAttribute("href", "/us/products/roasted-hojicha-refill")
    expect(container.querySelector("canvas")).toBeNull()
    expect(container.querySelectorAll("img")).toHaveLength(6)
  })

  it("renders the 3D frame canvas when frameCount > 0", () => {
    const { container } = render(<TinUnfold refillLinks={REFILL_LINKS} frameCount={48} />)

    expect(container.querySelector("canvas")).not.toBeNull()
    expect(container.querySelectorAll("img")).toHaveLength(0)
  })
})
