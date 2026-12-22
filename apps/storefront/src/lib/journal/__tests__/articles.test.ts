import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import { dirname, join } from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import { JOURNAL_ARTICLES, UPCOMING, getArticle } from "../articles.ts"
import { GLOSSARY_TERMS } from "../glossary.ts"
import type { ArticleBlock, JournalArticle } from "../types.ts"

const here = dirname(fileURLToPath(import.meta.url))
const publicDir = join(here, "..", "..", "..", "..", "public")

const BREW_IDS = [
  "usucha",
  "koicha",
  "iced-matcha",
  "matcha-latte",
  "hojicha-latte",
  "cold-whisked-matcha",
  "iced-matcha-latte",
  "strawberry-matcha-latte",
  "iced-hojicha-latte",
  "tools",
]
it("keeps branded search titles concise and unique across the journal", () => {
  const titles = JOURNAL_ARTICLES.map((a) => `${a.metaTitle} | Guirui Matcha`)
  assert.equal(new Set(titles).size, titles.length)
  for (const title of titles) {
    assert.ok(title.length >= 30 && title.length <= 60, title)
  }
})

const slugs = JOURNAL_ARTICLES.map((a) => a.slug)
const glossaryIds = GLOSSARY_TERMS.map((g) => g.id)

const blockTexts = (article: JournalArticle): string[] => [
  article.title,
  article.eyebrow,
  article.dek,
  article.metaDescription,
  article.hero.alt,
  ...(article.faq ?? []).flatMap((item) => [item.q, item.a]),
  ...article.blocks.flatMap((b: ArticleBlock) => {
    switch (b.type) {
      case "p":
      case "h2":
      case "h3":
        return [b.text]
      case "callout":
        return [b.title, b.text]
      case "list":
        return b.items
      case "table":
        return [b.caption ?? "", ...b.headers, ...b.rows.flat()]
      case "image":
        return [b.alt, b.caption ?? ""]
      case "cta":
        return [b.label]
    }
  }),
]

const isValidCtaHref = (href: string): boolean => {
  if (["/brew", "/glossary", "/origin", "/faq", "/contact"].includes(href)) {
    return true
  }
  const brew = href.match(/^\/brew\/([a-z-]+)(?:#[a-z-]+)?$/)
  if (brew) return BREW_IDS.includes(brew[1])
  const journal = href.match(/^\/journal\/([a-z0-9-]+)$/)
  if (journal) return slugs.includes(journal[1])
  const glossary = href.match(/^\/glossary#([a-z0-9-]+)$/)
  if (glossary) return glossaryIds.includes(glossary[1])
  return [
    "/products/ceremonial-matcha",
    "/products/roasted-hojicha",
    "/products/ritual-preparation-set",
  ].includes(href)
}

const BANNED_COPY = [
  "organic",
  "detox",
  "health",
  "antioxidant",
  "energy",
  "lab test",
  "pesticide-free",
  "pesticide free",
  "zero radiation",
  "heavy-metal free",
  "the only unesco",
]

const LLM_SMELL_PATTERNS: readonly RegExp[] = [
  /\bat a glance\b/i,
  /\bquick answer\b/i,
  /\bquick comparison\b/i,
  /\bkey takeaway\b/i,
  /\bkey insight\b/i,
  /\bone mountain\.\s+one\b/i,
  /\belevate(d|s|ing)?\b/i,
  /\bunlock(s|ed|ing)?\b/i,
  /\bunleash(es|ed|ing)?\b/i,
  /\bsupercharge(s|d|ing)?\b/i,
  /\bmaster the\b/i,
  /\bit['’]s not just\b/i,
  /\bgame-changer\b/i,
  /\bdelve(s|d|ing)?\b/i,
  /\btapestry\b/i,
]

const wordCount = (texts: readonly string[]): number =>
  texts
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length

describe("JOURNAL_ARTICLES", () => {
  it("has 41 articles with unique kebab-case slugs", () => {
    assert.equal(JOURNAL_ARTICLES.length, 41)
    assert.equal(new Set(slugs).size, slugs.length)
    for (const slug of slugs) assert.match(slug, /^[a-z0-9]+(-[a-z0-9]+)*$/)
  })

  it("is ordered newest first with valid calendar dates", () => {
    const dates = JOURNAL_ARTICLES.map((a) => a.publishedAt)
    assert.deepEqual([...dates].sort().reverse(), dates)
    for (const date of dates) {
      assert.match(date, /^\d{4}-\d{2}-\d{2}$/)
      assert.equal(new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10), date)
    }
  })

  for (const article of JOURNAL_ARTICLES) {
    describe(article.slug, () => {
      it("has valid metadata and 110-160 char metaDescription", () => {
        assert.match(article.publishedAt, /^\d{4}-\d{2}-\d{2}$/)
        assert.ok(article.title && article.eyebrow && article.dek)
        assert.ok(
          article.metaDescription.length >= 110 &&
            article.metaDescription.length <= 160,
          `metaDescription length ${article.metaDescription.length}`
        )
        assert.ok(article.readMinutes >= 3 && article.readMinutes <= 10)
        assert.ok(article.relatedSlugs.length >= 2)
        for (const rel of article.relatedSlugs) {
          assert.ok(slugs.includes(rel), `missing related slug ${rel}`)
          assert.notEqual(rel, article.slug)
        }
      })

      it("has at least 6 blocks and at least one cta", () => {
        assert.ok(article.blocks.length >= 6)
        assert.ok(article.blocks.some((b) => b.type === "cta"))
      })

      it("uses .webp images that exist on disk with alt text", () => {
        const card = article.hero.src.replace("/journal/", "/journal/cards/").replace(".webp", ".avif")
        assert.ok(existsSync(join(publicDir, card)), card)
        const images = [
          article.hero,
          ...article.blocks.filter(
            (b): b is Extract<ArticleBlock, { type: "image" }> => b.type === "image"
          ),
        ]
        for (const img of images) {
          assert.match(img.src, /^\/images\/.+\.webp$/)
          assert.ok(img.alt.trim().length > 0)
          assert.ok(
            existsSync(join(publicDir, img.src)),
            `missing image file ${img.src}`
          )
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
        const text = blockTexts(article).join("\n").toLowerCase()
        for (const word of BANNED_COPY) {
          assert.ok(!text.includes(word), `contains "${word}"`)
        }
        assert.doesNotMatch(text, /\bmg\b/i)
      })

      it("avoids LLM smells and meets depth and directory heading requirements", () => {
        assert.notEqual(
          article.blocks[0]?.type,
          "callout",
          "article should open with prose rather than a top callout"
        )
        const h2Count = article.blocks.filter((b) => b.type === "h2").length
        assert.ok(h2Count >= 2, `expected at least 2 h2 headings, got ${h2Count}`)

        const allTexts = blockTexts(article)
        const fullText = allTexts.join("\n")
        for (const pattern of LLM_SMELL_PATTERNS) {
          assert.doesNotMatch(fullText, pattern, `matched LLM smell ${pattern}`)
        }

        const bodyWords = wordCount(
          allTexts.slice(5) // blocks + faq
        )
        assert.ok(
          bodyWords >= 450,
          `expected at least 450 body/FAQ words, got ${bodyWords}`
        )
      })
    })
  }
})

describe("GLOSSARY_TERMS", () => {
  it("has 28 unique terms passing the brand claims guard", () => {
    assert.equal(GLOSSARY_TERMS.length, 28)
    assert.equal(new Set(glossaryIds).size, glossaryIds.length)
    for (const term of GLOSSARY_TERMS) {
      assert.match(term.id, /^[a-z0-9]+(-[a-z0-9]+)*$/)
      assert.ok(term.term && term.definition)
      if (term.relatedHref) {
        assert.ok(isValidCtaHref(term.relatedHref), `bad glossary href ${term.relatedHref}`)
      }
      const lower = `${term.term} ${term.definition}`.toLowerCase()
      for (const word of BANNED_COPY) {
        assert.ok(!lower.includes(word), `glossary ${term.id} contains "${word}"`)
      }
      assert.doesNotMatch(lower, /\bmg\b/i)
    }
  })
})

describe("getArticle", () => {
  it("finds an article by slug", () => {
    assert.equal(
      getArticle("whisk-without-lumps")?.title,
      "How to whisk matcha without lumps"
    )
  })

  it("returns undefined for unknown slugs", () => {
    assert.equal(getArticle("nope"), undefined)
  })
})

describe("UPCOMING", () => {
  it("is empty now that all planned articles are published", () => {
    assert.deepEqual(UPCOMING, [])
  })
})
