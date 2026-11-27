import assert from "node:assert/strict"
import { it } from "node:test"

import { defaultLocaleFor, locales, resolveLocale } from "../locales.ts"

it("supports en-US, en-CA and fr-CA", () => {
  assert.deepEqual(locales, ["en-US", "en-CA", "fr-CA"])
})

it("defaults Canada to en-CA and everything else to en-US", () => {
  assert.equal(defaultLocaleFor("ca"), "en-CA")
  assert.equal(defaultLocaleFor("us"), "en-US")
  assert.equal(defaultLocaleFor(null), "en-US")
})

it("falls back for an unknown or empty cookie value", () => {
  assert.equal(resolveLocale("de-DE", "us"), "en-US")
  assert.equal(resolveLocale("", "ca"), "en-CA")
  assert.equal(resolveLocale(undefined, "ca"), "en-CA")
  assert.equal(resolveLocale(null, null), "en-US")
})

it("honours a supported cookie value", () => {
  assert.equal(resolveLocale("fr-CA", "ca"), "fr-CA")
  assert.equal(resolveLocale("en-US", "ca"), "en-US")
})
