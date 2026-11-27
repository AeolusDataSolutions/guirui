import assert from "node:assert/strict"
import { it } from "node:test"

import { faireDirectUrl } from "../faire-direct.ts"

it("returns an https url as-is", () => {
  const url = "https://faire.com/direct/guirui"
  assert.equal(faireDirectUrl(url), url)
})

it("trims whitespace and returns the normalized href", () => {
  assert.equal(
    faireDirectUrl("  https://faire.com/direct/guirui  "),
    "https://faire.com/direct/guirui"
  )
})

it("rejects non-https, embedded credentials, and malformed values", () => {
  for (const bad of [
    undefined,
    "",
    "   ",
    "javascript:alert(1)",
    "http://faire.com",
    "https://user:pass@faire.com/x",
    "https://user@faire.com/x",
    "https://:pass@faire.com/x",
    "/direct/guirui",
    "not a url",
  ]) {
    assert.equal(faireDirectUrl(bad), null)
  }
})
