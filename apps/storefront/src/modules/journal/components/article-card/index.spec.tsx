import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { JOURNAL_ARTICLES } from "@lib/journal/articles"
import ArticleCard from "./index"

const article = JOURNAL_ARTICLES[0]

describe("ArticleCard", () => {
  it("links to the article page", () => {
    render(<ArticleCard article={article} />)
    expect(screen.getByRole("link")).toHaveAttribute("href", `/us/journal/${article.slug}`)
  })

  it("shows eyebrow, title and dek", () => {
    render(<ArticleCard article={article} />)
    expect(screen.getByText(article.eyebrow)).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: article.title })).toBeInTheDocument()
    expect(screen.getByText(article.dek)).toBeInTheDocument()
  })

  it("renders the hero image with alt text", () => {
    render(<ArticleCard article={article} />)
    expect(screen.getByRole("img")).toHaveAttribute("alt", article.hero.alt)
  })

  it("uses the given heading level", () => {
    render(<ArticleCard article={article} headingLevel={3} />)
    expect(screen.getByRole("heading", { level: 3 })).toBeInTheDocument()
  })
})
