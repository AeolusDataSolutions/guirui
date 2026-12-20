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
    origin: "https://wholesale-staging.guiruimatcha.com",
  })

  assert.match(txt, /^User-agent: \*/m)
  assert.match(txt, new RegExp(`Content-Signal: ${STAGING_CONTENT_SIGNAL}`))
  assert.match(txt, /^Disallow: \/$/m)
  assert.doesNotMatch(txt, /^Sitemap:/m)
})

test("buildRobotsTxt returns production rules with Content-Signal and sitemap", () => {
  const txt = buildRobotsTxt({
    isStaging: false,
    origin: "https://wholesale.guiruimatcha.com",
  })

  assert.match(txt, /^User-agent: \*/m)
  assert.match(txt, new RegExp(`Content-Signal: ${PRODUCTION_CONTENT_SIGNAL}`))
  assert.match(txt, /^Allow: \/$/m)
  assert.ok(txt.includes("Allow: /*/account$\n"))
  assert.ok(txt.includes("Allow: /*/account?\n"))
  assert.ok(txt.includes("Disallow: /*/account\n"))
  assert.match(txt, /^Disallow: \/cdn-cgi\/$/m)
  assert.match(txt, /^Disallow: \/\*\/cart$/m)
  assert.match(txt, /^Disallow: \/\*\/order\/$/m)
  assert.match(
    txt,
    /^Sitemap: https:\/\/wholesale\.guiruimatcha\.com\/sitemap\.xml$/m
  )
})
