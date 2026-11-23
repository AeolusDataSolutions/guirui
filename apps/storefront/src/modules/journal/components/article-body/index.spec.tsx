import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import type { ArticleBlock } from "@lib/journal/articles"
import ArticleBody from "./index"

const blocks: ArticleBlock[] = [
  { type: "h2", text: "A heading" },
  { type: "p", text: "A paragraph." },
  { type: "list", items: ["One", "Two"] },
  { type: "image", src: "/images/x.webp", alt: "An alt", caption: "A caption" },
  { type: "image", src: "/images/y.webp", alt: "No caption" },
  { type: "cta", href: "/brew", label: "Go brew" },
]

describe("ArticleBody", () => {
  it("renders headings, paragraphs and list items", () => {
    render(<ArticleBody blocks={blocks} />)
    expect(screen.getByRole("heading", { level: 2, name: "A heading" })).toBeInTheDocument()
    expect(screen.getByText("A paragraph.")).toBeInTheDocument()
    expect(screen.getAllByRole("listitem")).toHaveLength(2)
  })

  it("renders images with alt and optional caption", () => {
    render(<ArticleBody blocks={blocks} />)
    expect(screen.getByAltText("An alt")).toHaveAttribute("src", "/images/x.webp")
    expect(screen.getByText("A caption").tagName).toBe("FIGCAPTION")
    expect(screen.getByAltText("No caption")).toBeInTheDocument()
    expect(document.querySelectorAll("figcaption")).toHaveLength(1)
  })

  it("renders cta blocks as links", () => {
    render(<ArticleBody blocks={blocks} />)
    expect(screen.getByRole("link", { name: /Go brew/ })).toHaveAttribute("href", "/us/brew")
  })
})
