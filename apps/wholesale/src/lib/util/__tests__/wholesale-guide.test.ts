import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import {
  BAG_NET_GRAMS,
  SAMPLE_TOTAL_GRAMS,
  TEA_COMPARISON_ROWS,
  YIELD_EXAMPLES,
  drinksPerBag,
} from "../wholesale-guide.ts"

const FORBIDDEN_PATTERNS: readonly RegExp[] = [
  /\borganic\b/i,
  /stone[-\s]?ground/i,
  /stone[-\s]?milled/i,
  /lab[-\s]?tested/i,
  /pesticide[-\s]?free/i,
  /\buji\b/i,
  /\bjapanese\b/i,
  /free shipping on (the |your )?sample/i,
  /\byou pay shipping\b/i,
]

function collectStrings(value: unknown): string[] {
  if (typeof value === "string") return [value]
  if (Array.isArray(value)) return value.flatMap(collectStrings)
  if (value && typeof value === "object") {
    return Object.values(value).flatMap(collectStrings)
  }
  return []
}

test("drinksPerBag computes expected 1 kg bag yields and guards invalid doses", () => {
  assert.equal(BAG_NET_GRAMS, 1000)
  assert.equal(SAMPLE_TOTAL_GRAMS, 120)
  assert.equal(drinksPerBag(2), 500)
  assert.equal(drinksPerBag(3), 333)
  assert.equal(drinksPerBag(4), 250)
  assert.equal(drinksPerBag(0), 0)
  assert.equal(drinksPerBag(-2), 0)
  assert.equal(drinksPerBag(Number.NaN), 0)
  assert.deepEqual(
    YIELD_EXAMPLES.map((row) => row.drinks),
    [500, 333, 250]
  )
})

test("TEA_COMPARISON_ROWS covers all six wholesale teas with confirmed specs", () => {
  assert.deepEqual(
    TEA_COMPARISON_ROWS.map((row) => row.title),
    ["01 Mist", "02 Dew", "03 Grove", "04 Ridge", "05 Summit", "07 Ember"]
  )
  assert.deepEqual(
    TEA_COMPARISON_ROWS.map((row) => row.milling),
    ["15–25 µm", "10–15 µm", "10–15 µm", "5–10 µm", "5–10 µm", "Finely milled"]
  )
  const ember = TEA_COMPARISON_ROWS.find(
    (row) => row.handle === "ember-hojicha-1kg"
  )
  assert.equal(ember?.harvestKey, "notStated")
})

test("Home messages pass brand-claims guard and match guide row keys", () => {
  const messages = JSON.parse(
    readFileSync(
      new URL("../../../../messages/en-US.json", import.meta.url),
      "utf8"
    )
  ) as {
    Home: {
      guide: {
        bestFor: Record<string, string>
        harvest: Record<string, string>
      }
    }
  }

  for (const row of TEA_COMPARISON_ROWS) {
    assert.ok(
      messages.Home.guide.bestFor[row.bestForKey],
      `Missing bestFor key ${row.bestForKey}`
    )
    assert.ok(
      messages.Home.guide.harvest[row.harvestKey],
      `Missing harvest key ${row.harvestKey}`
    )
  }

  const strings = collectStrings(messages.Home)
  for (const text of strings) {
    for (const pattern of FORBIDDEN_PATTERNS) {
      assert.equal(
        pattern.test(text),
        false,
        `Forbidden claim matched ${pattern} in: ${text}`
      )
    }
  }
})
