import assert from "node:assert/strict"
import { test } from "node:test"
import {
  buildSameAs,
  buildWholesaleOrganizationJsonLd,
  parseSameAsEnv,
  toJsonLd,
} from "../json-ld.ts"

test("toJsonLd escapes opening angle brackets", () => {
  assert.equal(toJsonLd({ name: "</script><script>" }), '{"name":"\\u003c/script>\\u003cscript>"}')
})

test("parseSameAsEnv and buildSameAs validate, normalize, and dedupe", () => {
  const env = parseSameAsEnv(" https://faire.com/direct/guirui , , https://instagram.com/guirui ")
  const sameAs = buildSameAs(
    [
      "https://guiruimatcha.com/",
      ...env,
      "http://insecure.example/x",
      "https://user:pass@evil.example/x",
      "https://wholesale.guiruimatcha.com/us",
      "https://guiruimatcha.com",
      "not-a-url",
    ],
    "https://wholesale.guiruimatcha.com"
  )

  assert.deepEqual(sameAs, [
    "https://guiruimatcha.com",
    "https://faire.com/direct/guirui",
    "https://instagram.com/guirui",
  ])
})

test("buildWholesaleOrganizationJsonLd emits sameAs when non-empty and omits when empty", () => {
  const withLinks = buildWholesaleOrganizationJsonLd({
    origin: "https://wholesale.guiruimatcha.com",
    name: "Guirui Matcha Wholesale",
    legalName: "Guizhou Gui Rui Agricultural Development Co., Ltd.",
    email: "cafes@guiruimatcha.com",
    sameAs: ["https://guiruimatcha.com"],
  })
  assert.deepEqual(withLinks, {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Guirui Matcha Wholesale",
    url: "https://wholesale.guiruimatcha.com",
    legalName: "Guizhou Gui Rui Agricultural Development Co., Ltd.",
    email: "cafes@guiruimatcha.com",
    sameAs: ["https://guiruimatcha.com"],
  })

  const withoutLinks = buildWholesaleOrganizationJsonLd({
    origin: "https://wholesale.guiruimatcha.com",
    name: "Guirui Matcha Wholesale",
    sameAs: [],
  })
  assert.equal("sameAs" in withoutLinks, false)
})
