import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import type { ArticleBlock } from "@lib/journal/types"
import ArticleBody from "./index"

const blocks: ArticleBlock[] = [
  { type: "callout", title: "Quick answer", text: "Sift first and use 75°C water." },
  { type: "h2", text: "A heading" },
  { type: "h3", text: "A subheading" },
  { type: "p", text: "A paragraph." },
  { type: "list", items: ["One", "Two"] },
  {
    type: "table",
    caption: "Whisk comparison",
    headers: ["Prongs", "Use"],
    rows: [
      ["80", "Everyday usucha"],
      ["100", "Fine foam"],
    ],
  },
  { type: "image", src: "/images/x.webp", alt: "An alt", caption: "A caption" },
  { type: "image", src: "/images/y.webp", alt: "No caption" },
  { type: "cta", href: "/brew", label: "Go brew" },
]

describe("ArticleBody", () => {
  it("renders headings, callouts, paragraphs, tables and list items", () => {
    render(<ArticleBody blocks={blocks} />)
    expect(screen.getByRole("heading", { level: 2, name: "A heading" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 3, name: "A subheading" })).toBeInTheDocument()
    expect(screen.getByText("Quick answer")).toBeInTheDocument()
    expect(screen.getByText("A paragraph.")).toBeInTheDocument()
    expect(screen.getAllByRole("listitem")).toHaveLength(2)
    expect(screen.getByRole("table")).toBeInTheDocument()
    expect(screen.getByText("Everyday usucha")).toBeInTheDocument()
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
