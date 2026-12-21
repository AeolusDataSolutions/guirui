import { createElement } from "react"
import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import EditorialProductCard from "./index"

vi.mock("next/image", () => ({
  default: ({ priority, loading, src, alt }: {
    priority: boolean
    loading?: "eager" | "lazy"
    src: string
    alt: string
  }) => createElement("img", { src, alt, loading, "data-preload": priority }),
}))

describe("mobile product cutouts", () => {
  it.each([
    ["guirui-tin-cutout.webp", "?finish=matte-white-studio-v2"],
    ["ritual-preparation-set-hero-cutout.webp", ""],
  ])("keeps the original desktop %s without preloading it", (file, revision) => {
    const { container } = render(
      <EditorialProductCard
        href="/products/tea"
        title="Tea"
        thumbnail={`https://staging.guiruimatcha.com/images/products/${file}`}
        priority
      />
    )
    const source = container.querySelector("picture source")
    expect(source).toHaveAttribute("media", "(max-width: 576px)")
    expect(source).toHaveAttribute("srcset", `/images/products/cards/${file}${revision}`)
    const image = screen.getByRole("img", { name: "Tea" })
    expect(image).toHaveAttribute("src", `/images/products/${file}${revision}`)
    expect(image).toHaveAttribute("loading", "eager")
    expect(image).toHaveAttribute("data-preload", "false")
  })

  it.each([
    "https://example.com/images/products/guirui-tin-cutout.webp",
    "/images/products/future-cutout.webp",
  ])("does not rewrite %s", (src) => {
    const { container } = render(
      <EditorialProductCard href="/products/tea" title="Tea" thumbnail={src} priority />
    )
    expect(container.querySelector("picture")).toBeNull()
    const image = screen.getByRole("img", { name: "Tea" })
    expect(image).toHaveAttribute("src", src)
    expect(image).toHaveAttribute("data-preload", "true")
  })
})
