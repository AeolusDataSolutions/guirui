import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { JOURNAL_ARTICLES } from "../articles.ts"
import { articleJsonLd } from "../structured-data.ts"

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
    assert.equal(ld.dateModified, article.publishedAt)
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
