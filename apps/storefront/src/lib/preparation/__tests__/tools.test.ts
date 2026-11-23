import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { PREP_TOOLS, TOOL_SUBSTITUTES, WHISK_CARE } from "../tools.ts"

describe("tools", () => {
  it("PREP_TOOLS ids and order", () => {
    assert.deepEqual(
      PREP_TOOLS.map((t) => t.id),
      ["chasen", "chashaku", "sieve", "chawan", "ewer"],
    )
    for (const t of PREP_TOOLS) {
      assert.ok(t.name && t.gloss && t.purpose)
    }
    assert.equal(PREP_TOOLS[0].name, "Bamboo whisk (chasen)")
  })

  it("WHISK_CARE has 4 steps", () => {
    assert.equal(WHISK_CARE.length, 4)
    for (const s of WHISK_CARE) assert.ok(s.title && s.body)
  })

  it("TOOL_SUBSTITUTES has 3 entries", () => {
    assert.equal(TOOL_SUBSTITUTES.length, 3)
    for (const s of TOOL_SUBSTITUTES) assert.ok(s.q && s.a)
  })

  it("copy guard", () => {
    const text = [...WHISK_CARE, ...TOOL_SUBSTITUTES].map((e) => JSON.stringify(e)).join(" ")
    assert.doesNotMatch(text, /organic|detox|health|antioxidant|energy|\bmg\b/i)
  })
})
