import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { JOURNAL_ARTICLES, UPCOMING, getArticle } from "../articles.ts"
import type { ArticleBlock, JournalArticle } from "../articles.ts"

const BREW_IDS = ["usucha", "koicha", "iced-matcha", "matcha-latte", "hojicha-latte", "tools"]
const slugs = JOURNAL_ARTICLES.map((a) => a.slug)

const blockTexts = (article: JournalArticle): string[] => [
  article.title,
  article.eyebrow,
  article.dek,
  article.hero.alt,
  ...article.blocks.flatMap((b: ArticleBlock) => {
    switch (b.type) {
      case "p":
      case "h2":
        return [b.text]
      case "list":
        return b.items
      case "image":
        return [b.alt, b.caption ?? ""]
      case "cta":
        return [b.label]
    }
  }),
]

const isValidCtaHref = (href: string): boolean => {
  if (href === "/brew") return true
  const brew = href.match(/^\/brew\/([a-z-]+)$/)
  if (brew) return BREW_IDS.includes(brew[1])
  const journal = href.match(/^\/journal\/([a-z0-9-]+)$/)
  if (journal) return slugs.includes(journal[1])
  return ["/products/ceremonial-matcha", "/products/roasted-hojicha"].includes(href)
}

describe("JOURNAL_ARTICLES", () => {
  it("has three articles with unique kebab-case slugs", () => {
    assert.equal(JOURNAL_ARTICLES.length, 3)
    assert.equal(new Set(slugs).size, slugs.length)
    for (const slug of slugs) assert.match(slug, /^[a-z0-9]+(-[a-z0-9]+)*$/)
  })

  it("is ordered newest first", () => {
    const dates = JOURNAL_ARTICLES.map((a) => a.publishedAt)
    assert.deepEqual([...dates].sort().reverse(), dates)
  })

  for (const article of JOURNAL_ARTICLES) {
    describe(article.slug, () => {
      it("has valid metadata", () => {
        assert.match(article.publishedAt, /^\d{4}-\d{2}-\d{2}$/)
        assert.ok(article.title && article.eyebrow && article.dek)
        assert.ok(article.readMinutes >= 3 && article.readMinutes <= 5)
      })

      it("has 6 to 12 blocks and at least one cta", () => {
        assert.ok(article.blocks.length >= 6 && article.blocks.length <= 12)
        assert.ok(article.blocks.some((b) => b.type === "cta"))
      })

      it("uses .webp images under /images/ with alt text", () => {
        const images = [
          article.hero,
          ...article.blocks.filter(
            (b): b is Extract<ArticleBlock, { type: "image" }> => b.type === "image"
          ),
        ]
        for (const img of images) {
          assert.match(img.src, /^\/images\/.+\.webp$/)
          assert.ok(img.alt.trim().length > 0)
        }
      })

      it("only links cta blocks to known internal routes", () => {
        for (const b of article.blocks) {
          if (b.type !== "cta") continue
          assert.ok(b.href.startsWith("/"))
          assert.ok(isValidCtaHref(b.href), `bad href ${b.href}`)
          assert.ok(b.label.trim().length > 0)
        }
      })

      it("passes the brand claims copy guard", () => {
        const banned = ["organic", "detox", "health", "antioxidant", "energy", "lab test", "mg"]
        const text = blockTexts(article).join("\n").toLowerCase()
        for (const word of banned) {
          assert.ok(!text.includes(word), `contains "${word}"`)
        }
      })
    })
  }
})

describe("getArticle", () => {
  it("finds an article by slug", () => {
    assert.equal(getArticle("whisk-without-lumps")?.title, "How to whisk matcha without lumps")
  })

  it("returns undefined for unknown slugs", () => {
    assert.equal(getArticle("nope"), undefined)
  })
})

describe("UPCOMING", () => {
  it("holds the two remaining coming-soon titles", () => {
    assert.deepEqual(
      UPCOMING.map((u) => u.title),
      [
        "Guizhou matcha: a new name from an old tea province",
        "Chinese and Japanese matcha, side by side",
      ]
    )
    for (const u of UPCOMING) assert.ok(u.blurb.length > 0)
  })
})
