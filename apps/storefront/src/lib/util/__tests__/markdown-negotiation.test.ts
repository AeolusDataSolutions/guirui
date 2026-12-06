import assert from "node:assert/strict"
import { test } from "node:test"
import {
  appendVaryAccept,
  estimateMarkdownTokens,
  htmlToMarkdown,
  isMarkdownEligiblePath,
  wantsMarkdown,
} from "../markdown-negotiation.ts"

test("wantsMarkdown negotiates Accept header and respects bypass header", () => {
  assert.equal(wantsMarkdown("text/markdown"), true)
  assert.equal(wantsMarkdown("text/markdown, text/html;q=0.9"), true)
  assert.equal(wantsMarkdown("text/html, text/markdown;q=0.5"), false)
  assert.equal(wantsMarkdown("text/html,application/xhtml+xml"), false)
  assert.equal(wantsMarkdown("*/*"), false)
  assert.equal(wantsMarkdown("text/markdown;q=0"), false)
  assert.equal(wantsMarkdown("text/markdown", "1"), false)
  assert.equal(wantsMarkdown(null), false)
})

test("isMarkdownEligiblePath excludes api, ingest, feeds, and files", () => {
  assert.equal(isMarkdownEligiblePath("/us"), true)
  assert.equal(isMarkdownEligiblePath("/us/products/yame-gold"), true)
  assert.equal(isMarkdownEligiblePath("/api/markdown"), false)
  assert.equal(isMarkdownEligiblePath("/ingest/e"), false)
  assert.equal(isMarkdownEligiblePath("/us/feeds/google-merchant.xml"), false)
  assert.equal(isMarkdownEligiblePath("/robots.txt"), false)
})

test("htmlToMarkdown extracts main content and strips scripts/nav", () => {
  const html = `
    <html>
      <head><title>Easterlies Matcha</title></head>
      <body>
        <nav><a href="/cart">Cart</a></nav>
        <main>
          <h1>Ceremonial Matcha</h1>
          <p>First harvest from <strong>Yame</strong> &amp; Uji.</p>
          <ul><li>Stone-milled</li><li>Single cultivar</li></ul>
          <a href="/us/store">Shop now</a>
        </main>
        <script>console.log("ignore")</script>
      </body>
    </html>
  `
  const md = htmlToMarkdown(html)
  assert.match(md, /^# Ceremonial Matcha/m)
  assert.doesNotMatch(md, /^# Easterlies Matcha/m)
  assert.match(md, /First harvest from \*\*Yame\*\* & Uji\./)
  assert.match(md, /^- Stone-milled/m)
  assert.match(md, /\[Shop now\]\(\/us\/store\)/)
  assert.doesNotMatch(md, /console\.log/)
  assert.doesNotMatch(md, /\[Cart\]/)

  const withoutH1 = htmlToMarkdown(
    "<html><head><title>Easterlies Matcha</title></head><body><main><p>Body text</p></main></body></html>"
  )
  assert.match(withoutH1, /^# Easterlies Matcha\n\nBody text$/)
})

test("estimateMarkdownTokens and appendVaryAccept behave deterministically", () => {
  assert.equal(estimateMarkdownTokens(""), 0)
  assert.equal(estimateMarkdownTokens("12345678"), 2)

  const headers = new Headers()
  appendVaryAccept(headers)
  assert.equal(headers.get("vary"), "Accept")
  appendVaryAccept(headers)
  assert.equal(headers.get("vary"), "Accept")

  const existing = new Headers({ Vary: "Accept-Encoding" })
  appendVaryAccept(existing)
  assert.equal(existing.get("vary"), "Accept-Encoding, Accept")
})
