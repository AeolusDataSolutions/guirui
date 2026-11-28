import assert from "node:assert/strict"
import { it } from "node:test"

import { withLocaleHeader } from "../locale-header.ts"

it("adds x-medusa-locale when a locale is set", () => {
  assert.deepEqual(withLocaleHeader({ accept: "application/json" }, "fr-CA"), {
    accept: "application/json",
    "x-medusa-locale": "fr-CA",
  })
})

it("does not override a caller-supplied header", () => {
  const headers = { "x-medusa-locale": "en-US" }
  assert.deepEqual(withLocaleHeader(headers, "fr-CA"), headers)
  const capitalizedHeaders = { "X-Medusa-Locale": "en-CA" }
  assert.deepEqual(
    withLocaleHeader(capitalizedHeaders, "fr-CA"),
    capitalizedHeaders
  )
})

it("adds nothing when the locale is null", () => {
  assert.deepEqual(withLocaleHeader(undefined, null), {})
  assert.deepEqual(withLocaleHeader({ accept: "application/json" }, null), {
    accept: "application/json",
  })
})
