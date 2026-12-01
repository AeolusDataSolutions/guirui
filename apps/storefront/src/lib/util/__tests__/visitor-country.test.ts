import assert from "node:assert/strict"
import { test } from "node:test"
import { resolveCountry } from "../visitor-country.ts"

const regions = new Set(["us", "ca"])
const base = { available: regions, fallback: "us" }

test("the country in the address wins over everything", () => {
  assert.equal(
    resolveCountry({ ...base, fromUrl: "US", chosen: "ca", visitor: "CA" }),
    "us"
  )
})

test("a country the shopper chose wins over where they are", () => {
  assert.equal(resolveCountry({ ...base, chosen: "us", visitor: "CA" }), "us")
})

test("Canadian and US visitors get their own region", () => {
  assert.equal(resolveCountry({ ...base, visitor: "CA" }), "ca")
  assert.equal(resolveCountry({ ...base, visitor: "US" }), "us")
})

test("unknown, Tor and unsupported countries fall back", () => {
  for (const visitor of ["XX", "T1", "FR", "", null, undefined]) {
    assert.equal(resolveCountry({ ...base, visitor }), "us")
  }
})

test("ignores values that aren't a region", () => {
  assert.equal(
    resolveCountry({ ...base, fromUrl: "store", chosen: "zz", visitor: "CA" }),
    "ca"
  )
})

test("uses any region when the fallback isn't one, and none when there are none", () => {
  assert.equal(
    resolveCountry({ available: new Set(["ca"]), fallback: "us" }),
    "ca"
  )
  assert.equal(
    resolveCountry({ available: new Set(), fallback: "us" }),
    undefined
  )
})
