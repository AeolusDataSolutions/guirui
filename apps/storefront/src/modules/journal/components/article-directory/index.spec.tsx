import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { JOURNAL_ARTICLES } from "@lib/journal/articles"
import { extractArticleHeadings } from "@lib/journal/headings"
import ArticleDirectory from "./index"

describe("ArticleDirectory", () => {
  const sample = JOURNAL_ARTICLES[0]
  const sections = extractArticleHeadings(sample.blocks)

  it("renders section anchors, marks the active article, and lists all 40 articles", () => {
    render(
      <ArticleDirectory
        currentSlug={sample.slug}
        currentCategory={sample.category}
        sections={sections}
        hasFaq={Boolean(sample.faq?.length)}
        articles={JOURNAL_ARTICLES}
      />
    )

    const nav = screen.getByRole("navigation", { name: "Article directory" })
    expect(nav).toBeInTheDocument()

    const currentLinks = screen.getAllByRole("link", { name: sample.title })
    expect(
      currentLinks.some((link) => link.getAttribute("aria-current") === "page")
    ).toBe(true)

    for (const section of sections) {
      const anchorLinks = screen.getAllByRole("link", { name: section.text })
      expect(
        anchorLinks.some(
          (link) => link.getAttribute("href") === `#${section.id}`
        )
      ).toBe(true)
    }

    expect(
      screen
        .getAllByRole("link", { name: `All ${JOURNAL_ARTICLES.length} articles` })
        .length
    ).toBeGreaterThan(0)
  })
})
