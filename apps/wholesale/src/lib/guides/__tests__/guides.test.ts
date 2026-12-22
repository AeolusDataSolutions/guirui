import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import { dirname, join } from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import { WHOLESALE_GUIDES, getWholesaleGuide } from "../guides.ts"
import {
  guideArticleJsonLd,
  guideBreadcrumbJsonLd,
  guideFaqJsonLd,
} from "../structured-data.ts"

const here = dirname(fileURLToPath(import.meta.url))
const publicDir = join(here, "..", "..", "..", "..", "public")

const BANNED_COPY = [
  "organic",
  "detox",
  "health",
  "antioxidant",
  "energy",
  "lab test",
  "stone-milled",
  "stone-ground",
  "pesticide-free",
  "pesticide free",
  "zero radiation",
  "heavy-metal free",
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
  /\byou pay shipping\b/i,
]

const wordCount = (text: string): number =>
  text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length

describe("WHOLESALE_GUIDES", () => {
  it("has 5 guides with unique kebab-case slugs and spaced dates <= 2026-12-07", () => {
    assert.equal(WHOLESALE_GUIDES.length, 5)
    const slugs = WHOLESALE_GUIDES.map((g) => g.slug)
    assert.equal(new Set(slugs).size, slugs.length)
    for (const slug of slugs) assert.match(slug, /^[a-z0-9]+(-[a-z0-9]+)*$/)

    const dates = WHOLESALE_GUIDES.map((g) => g.publishedAt)
    assert.deepEqual([...dates].sort().reverse(), dates)
    assert.equal(new Set(dates).size, dates.length)
    for (const d of dates) assert.ok(d <= "2026-12-07")
  })

  for (const guide of WHOLESALE_GUIDES) {
    it(`${guide.slug} has valid metaDescription, existing .webp hero, and passes copy guard`, () => {
      assert.ok(
        guide.metaDescription.length >= 110 &&
          guide.metaDescription.length <= 160,
        `metaDescription length ${guide.metaDescription.length}`
      )
      assert.match(guide.hero.src, /^\/images\/guides\/.+\.webp$/)
      assert.ok(existsSync(join(publicDir, guide.hero.src)), guide.hero.src)
      const card = guide.hero.src.replace("/guides/", "/guides/cards/").replace(".webp", ".avif")
      assert.ok(existsSync(join(publicDir, card)), card)

      const allText = [
        guide.title,
        guide.dek,
        guide.metaDescription,
        ...guide.faq.flatMap((f) => [f.q, f.a]),
        ...guide.blocks.flatMap((b) => {
          switch (b.type) {
            case "p":
            case "h2":
              return [b.text]
            case "callout":
              return [b.title, b.text]
            case "list":
              return b.items
            case "table":
              return [b.caption ?? "", ...b.headers, ...b.rows.flat()]
            case "cta":
              return [b.label]
          }
        }),
      ]
        .join("\n")
        .toLowerCase()

      for (const word of BANNED_COPY) {
        assert.ok(!allText.includes(word), `${guide.slug} contains "${word}"`)
      }
      assert.doesNotMatch(allText, /\bmg\b/i)

      assert.notEqual(
        guide.blocks[0]?.type,
        "callout",
        `${guide.slug} should open with prose rather than a top callout`
      )
      const h2Count = guide.blocks.filter((b) => b.type === "h2").length
      assert.ok(h2Count >= 2, `${guide.slug} needs at least 2 h2 headings, got ${h2Count}`)

      for (const pattern of LLM_SMELL_PATTERNS) {
        assert.doesNotMatch(allText, pattern, `${guide.slug} matched LLM smell ${pattern}`)
      }

      const words = wordCount(allText)
      assert.ok(words >= 350, `${guide.slug} expected >= 350 words, got ${words}`)
    })
  }

  it("looks up guides by slug and builds valid JSON-LD", () => {
    const first = getWholesaleGuide("bulk-matcha-buying-guide-cafes")
    assert.ok(first)
    const ld = guideArticleJsonLd(first, {
      pageUrl: "https://wholesale.guiruimatcha.com/us/guides/bulk-matcha-buying-guide-cafes",
      siteUrl: "https://wholesale.guiruimatcha.com",
      brandName: "Guirui Matcha",
    }) as Record<string, unknown>
    assert.equal(ld["@type"], "Article")
    assert.equal(ld.dateModified, first.updatedAt)
    assert.ok(first.updatedAt >= first.publishedAt)
    assert.ok(guideFaqJsonLd(first.faq))
    assert.equal(
      (guideBreadcrumbJsonLd([{ name: "Home", url: "https://wholesale.guiruimatcha.com/us" }]) as Record<string, unknown>)["@type"],
      "BreadcrumbList"
    )
  })
})
