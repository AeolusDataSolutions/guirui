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

  it("uses a mobile crop that matches the preload and retains the desktop painting", () => {
    const { container } = render(<BrewHero />)
    const source = container.querySelector("picture source")
    const preload = document.querySelector('link[href="/images/brew/mobile/hero-brew.avif"]')
    expect(source).toHaveAttribute("srcset", "/images/brew/mobile/hero-brew.avif")
    expect(preload).toHaveAttribute("media", source?.getAttribute("media"))
    expect(screen.getByRole("img")).toHaveAttribute("src", PREP_ILLUSTRATIONS.hero.src)
  })

  it("has a real h1", () => {
    render(<BrewHero />)
    expect(
      screen.getByRole("heading", { level: 1, name: "Sift. Pour. Whisk." })
    ).toBeInTheDocument()
  })
})
