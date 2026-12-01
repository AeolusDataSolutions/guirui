import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import CategoryTiles from "."

describe("CategoryTiles", () => {
  it("links each tile to its localized shop or brew destination", () => {
    render(<CategoryTiles />)

    expect(screen.getAllByRole("link")).toHaveLength(4)
    expect(screen.getByRole("link", { name: "Shop now for Matcha" }))
      .toHaveAttribute("href", "/us/products/ceremonial-matcha")
    expect(screen.getByRole("link", { name: "Shop now for Hojicha" }))
      .toHaveAttribute("href", "/us/products/roasted-hojicha")
    expect(screen.getByRole("link", { name: "Shop now for Teaware" }))
      .toHaveAttribute("href", "/us/store#teaware")
    expect(screen.getByRole("link", { name: "Read brew guides" }))
      .toHaveAttribute("href", "/us/brew")
  })
})
