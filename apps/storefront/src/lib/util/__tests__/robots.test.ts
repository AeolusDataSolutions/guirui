import assert from "node:assert/strict"
import { test } from "node:test"
import {
  PRODUCTION_CONTENT_SIGNAL,
  STAGING_CONTENT_SIGNAL,
  buildRobotsTxt,
} from "../robots.ts"

test("buildRobotsTxt returns staging disallow with Content-Signal", () => {
  const txt = buildRobotsTxt({
    isStaging: true,
    canonicalBase: "https://staging.guiruimatcha.com",
  })

  assert.match(txt, /^User-agent: \*/m)
  assert.match(txt, new RegExp(`Content-Signal: ${STAGING_CONTENT_SIGNAL}`))
  assert.match(txt, /^Disallow: \/$/m)
  assert.doesNotMatch(txt, /^Sitemap:/m)
})

test("buildRobotsTxt returns production rules with Content-Signal and sitemap", () => {
  const txt = buildRobotsTxt({
    isStaging: false,
    wholesaleSitemap: "https://wholesale.guiruimatcha.com/sitemap.xml",
    canonicalBase: "https://guiruimatcha.com",
  })

  assert.match(txt, /^User-agent: \*/m)
  assert.match(txt, new RegExp(`Content-Signal: ${PRODUCTION_CONTENT_SIGNAL}`))
  assert.ok(txt.includes("Sitemap: https://wholesale.guiruimatcha.com/sitemap.xml"))
  assert.match(txt, /^Allow: \/$/m)
  assert.match(txt, /^Disallow: \/api$/m)
  assert.match(txt, /^Disallow: \/cdn-cgi\/$/m)
  assert.match(txt, /^Disallow: \/cart$/m)
  assert.match(txt, /^Disallow: \/\*\/checkout$/m)
  assert.match(txt, /^Sitemap: https:\/\/guiruimatcha\.com\/sitemap\.xml$/m)
})
