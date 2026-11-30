import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { buildSpecRows } from "../product-specs.ts"

const full = {
  metadata: {
    kind: "matcha",
    label: "Mist",
    packshot_background: "/images/guirui/x.webp",
    grade: "Ceremonial",
    best_for: "Usucha",
    tasting_notes: "Sweet",
    ingredients: "Green tea powder",
    origin: "Guizhou",
    packaging: "1 kg bag",
    sourcing: "Single origin, single cultivar",
    harvest: "First harvest",
    milling: "Machine-milled to 5–10 µm",
    storage: "Cool",
    producer: "Guirui",
  },
  variants: [{ sku: "MIST-1KG", metadata: { net_grams: 1000, servings: 500 } }],
  weight: 1100,
  height: 200,
  width: null,
  length: 100,
}

describe("buildSpecRows", () => {
  it("orders rows and never prints unknown keys", () => {
    const rows = buildSpecRows(full)
    assert.deepEqual(
      rows.map((r) => r.id),
      [
        "grade", "bestFor", "tastingNotes", "ingredients", "origin", "sourcing", "harvest", "netWeight",
        "servings", "milling", "packaging", "storage", "producer", "sku", "weight", "dimensions",
      ]
    )
    assert.equal(JSON.stringify(rows).includes("packshot"), false)
    assert.equal(JSON.stringify(rows).includes("Mist"), false)
  })

  it("formats weight and servings", () => {
    const rows = buildSpecRows(full)
    assert.equal(rows.find((r) => r.id === "netWeight")?.valueKey, "netWeightKg")
    assert.deepEqual(rows.find((r) => r.id === "servings")?.valueParams, { count: 500 })
    assert.deepEqual(rows.find((r) => r.id === "dimensions")?.valueParams, {
      height: "200",
      width: "–",
      length: "100",
    })
  })

  it("uses grams for other net weights", () => {
    const rows = buildSpecRows({ variants: [{ metadata: { net_grams: "250" } }] })
    assert.deepEqual(rows, [
      { id: "netWeight", valueKey: "netWeightGrams", valueParams: { grams: 250 } },
    ])
  })

  it("omits rows without a value", () => {
    assert.deepEqual(buildSpecRows({}), [])
    assert.deepEqual(buildSpecRows({ metadata: { grade: "  ", origin: 3 }, variants: [{ sku: "" }] }), [])
  })
})
