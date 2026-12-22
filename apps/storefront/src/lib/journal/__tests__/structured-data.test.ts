import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { JOURNAL_ARTICLES } from "../articles.ts"
import {
  articleJsonLd,
  breadcrumbJsonLd,
  faqJsonLd,
} from "../structured-data.ts"

const article = JOURNAL_ARTICLES[0]
const opts = {
  pageUrl: "https://example.com/us/journal/x",
  siteUrl: "https://example.com/",
  brandName: "Guirui Matcha",
}

describe("articleJsonLd", () => {
  const ld = articleJsonLd(article, opts)

  it("is a schema.org Article", () => {
    assert.equal(ld["@context"], "https://schema.org")
    assert.equal(ld["@type"], "Article")
  })

  it("maps headline, description and dates", () => {
    assert.equal(ld.headline, article.title)
    assert.equal(ld.description, article.dek)
    assert.equal(ld.datePublished, article.publishedAt)
    assert.equal(ld.dateModified, article.updatedAt ?? article.publishedAt)
  })

  it("uses an absolute image URL without double slashes", () => {
    assert.deepEqual(ld.image, [`https://example.com${article.hero.src}`])
    assert.ok(!String(ld.image).replace("https://", "").includes("//"))
  })

  it("names the brand as author and publisher", () => {
    const org = { "@type": "Organization", name: "Guirui Matcha" }
    assert.deepEqual(ld.author, org)
    assert.deepEqual(ld.publisher, org)
  })

  it("points mainEntityOfPage at the page URL", () => {
    assert.deepEqual(ld.mainEntityOfPage, { "@type": "WebPage", "@id": opts.pageUrl })
  })
})

describe("faqJsonLd and breadcrumbJsonLd", () => {
  it("builds FAQPage schema and returns null when empty", () => {
    assert.equal(faqJsonLd([]), null)
    const ld = faqJsonLd([{ q: "Question?", a: "Answer." }]) as Record<string, any>
    assert.equal(ld["@type"], "FAQPage")
    assert.equal(ld.mainEntity[0].name, "Question?")
    assert.equal(ld.mainEntity[0].acceptedAnswer.text, "Answer.")
  })

  it("builds BreadcrumbList schema with sequential positions", () => {
    const ld = breadcrumbJsonLd([
      { name: "Home", url: "https://example.com/us" },
      { name: "Journal", url: "https://example.com/us/journal" },
    ]) as Record<string, any>
    assert.equal(ld["@type"], "BreadcrumbList")
    assert.equal(ld.itemListElement[0].position, 1)
    assert.equal(ld.itemListElement[1].position, 2)
  })
})
