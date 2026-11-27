import assert from "node:assert/strict"
import { it } from "node:test"

import { faireDirectUrl } from "../faire-direct.ts"

it("returns an https url as-is", () => {
  const url = "https://faire.com/direct/guirui"
  assert.equal(faireDirectUrl(url), url)
})

it("rejects non-https and malformed values", () => {
  for (const bad of [
    undefined,
    "",
    "javascript:alert(1)",
    "http://faire.com",
    "/direct/guirui",
    "not a url",
  ]) {
    assert.equal(faireDirectUrl(bad), null)
  }
})
