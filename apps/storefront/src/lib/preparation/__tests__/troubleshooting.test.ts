import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { PREP_METHODS } from "../methods.ts"
import { TROUBLESHOOTING } from "../troubleshooting.ts"

const usucha = PREP_METHODS.usucha.steps
const byTitle = (t: string) => usucha.find((s) => s.title === t)!

describe("TROUBLESHOOTING", () => {
  it("has four non-empty entries", () => {
    assert.equal(TROUBLESHOOTING.length, 4)
    for (const { q, a } of TROUBLESHOOTING) {
      assert.ok(q.trim().length > 0)
      assert.ok(a.trim().length > 0)
    }
  })

  it("quotes the same numbers as the usucha registry entry", () => {
    const text = TROUBLESHOOTING.map((e) => e.a).join(" ")
    assert.ok(text.includes(`${byTitle("Pour").waterMl}ml`))
    assert.ok(text.includes(`${byTitle("Pour").tempC}°C`))
    assert.ok(text.includes(`${byTitle("Sift").grams}g`))
  })

  it("introduces no temperature or volume absent from the registry", () => {
    const allowed = new Set(["70ml", "75°C", "165°F", "2g", "20 seconds"])
    const text = TROUBLESHOOTING.map((e) => e.a).join(" ")
    const found = text.match(/\d+\s?(ml|°C|°F|g|seconds)/g) ?? []
    for (const f of found) assert.ok(allowed.has(f), `unexpected ${f}`)
  })
})
