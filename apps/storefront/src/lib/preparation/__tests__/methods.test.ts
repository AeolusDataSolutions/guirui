import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import { dirname, join } from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import {
  PREP_ILLUSTRATIONS,
  PREP_METHOD_ORDER,
  PREP_METHODS,
  cToF,
  formatRange,
  formatTemp,
  isPrepMethodId,
  methodPath,
  methodsForGradeLevel,
  selectMethods,
} from "../methods.ts"

const here = dirname(fileURLToPath(import.meta.url))
const publicDir = join(here, "..", "..", "..", "..", "public")

const summarize = (input: { kind?: string; use?: string[] }) =>
  selectMethods(input).map((s) => [s.method.id, s.recommended])

describe("selectMethods", () => {
  it("01 Mist: latte first, then usucha and iced", () => {
    assert.deepEqual(summarize({ kind: "matcha", use: ["latte", "baking"] }), [
      ["matcha-latte", true],
      ["usucha", false],
      ["iced-matcha", false],
    ])
  })

  it("02 Dew", () => {
    assert.deepEqual(summarize({ kind: "matcha", use: ["latte", "usucha"] }), [
      ["matcha-latte", true],
      ["usucha", true],
      ["iced-matcha", false],
    ])
  })

  it("03 Grove", () => {
    assert.deepEqual(summarize({ kind: "matcha", use: ["usucha"] }), [
      ["usucha", true],
      ["iced-matcha", false],
      ["matcha-latte", false],
    ])
  })

  it("04 Ridge", () => {
    assert.deepEqual(summarize({ kind: "matcha", use: ["usucha", "koicha"] }), [
      ["usucha", true],
      ["koicha", true],
      ["iced-matcha", false],
      ["matcha-latte", false],
    ])
  })

  it("05 Summit", () => {
    assert.deepEqual(summarize({ kind: "matcha", use: ["koicha", "usucha"] }), [
      ["koicha", true],
      ["usucha", true],
      ["iced-matcha", false],
      ["matcha-latte", false],
    ])
  })

  it("never adds koicha unless recommended", () => {
    const ids = selectMethods({ kind: "matcha", use: ["latte"] }).map(
      (s) => s.method.id
    )
    assert.ok(!ids.includes("koicha"))
  })

  it("matcha with no use still offers the defaults", () => {
    assert.deepEqual(summarize({ kind: "matcha" }), [
      ["usucha", false],
      ["iced-matcha", false],
      ["matcha-latte", false],
    ])
  })

  it("06 Ember hojicha: only hojicha latte, recommended", () => {
    assert.deepEqual(summarize({ kind: "hojicha", use: ["latte", "baking"] }), [
      ["hojicha-latte", true],
    ])
  })

  it("hojicha without latte use is not recommended", () => {
    assert.deepEqual(summarize({ kind: "hojicha", use: ["baking"] }), [
      ["hojicha-latte", false],
    ])
  })

  it("flight and bundle", () => {
    const expected = [
      ["usucha", false],
      ["iced-matcha", false],
      ["matcha-latte", false],
    ]
    assert.deepEqual(summarize({ kind: "flight" }), expected)
    assert.deepEqual(summarize({ kind: "bundle" }), expected)
  })

  it("teaware and undefined return nothing", () => {
    assert.deepEqual(selectMethods({ kind: "teaware" }), [])
    assert.deepEqual(selectMethods({}), [])
    assert.deepEqual(selectMethods({ kind: undefined, use: ["usucha"] }), [])
  })

  it("ignores unknown use values", () => {
    assert.deepEqual(summarize({ kind: "matcha", use: ["smoothie", "usucha"] }), [
      ["usucha", true],
      ["iced-matcha", false],
      ["matcha-latte", false],
    ])
  })

  it("never returns duplicates", () => {
    const ids = selectMethods({ kind: "matcha", use: ["usucha", "usucha"] }).map(
      (s) => s.method.id
    )
    assert.equal(new Set(ids).size, ids.length)
  })

  it("does not mutate the input or the registry", () => {
    const use = ["koicha", "usucha"]
    const snapshot = JSON.stringify(PREP_METHODS)
    selectMethods({ kind: "matcha", use })
    assert.deepEqual(use, ["koicha", "usucha"])
    assert.equal(JSON.stringify(PREP_METHODS), snapshot)
  })
})

describe("registry integrity", () => {
  it("order matches registry ids", () => {
    assert.deepEqual(PREP_METHOD_ORDER, [
      "usucha",
      "koicha",
      "iced-matcha",
      "matcha-latte",
      "hojicha-latte",
    ])
    for (const id of PREP_METHOD_ORDER) {
      assert.equal(PREP_METHODS[id].id, id)
    }
  })

  it("every step has a title and body", () => {
    for (const id of PREP_METHOD_ORDER) {
      for (const step of PREP_METHODS[id].steps) {
        assert.ok(step.title.trim().length > 0, `${id} step title`)
        assert.ok(step.body.trim().length > 0, `${id} step body`)
      }
    }
  })

  it("every illustration is under /images/brew/ with alt and exists on disk", () => {
    const all = [
      ...Object.values(PREP_ILLUSTRATIONS),
      ...PREP_METHOD_ORDER.flatMap((id) => {
        const m = PREP_METHODS[id]
        return [
          m.illustration,
          ...m.steps.flatMap((s) => (s.illustration ? [s.illustration] : [])),
        ]
      }),
    ]
    assert.ok(all.length > 0)
    for (const ill of all) {
      assert.ok(ill.src.startsWith("/images/brew/"), ill.src)
      assert.ok(ill.alt.trim().length > 0, `alt for ${ill.src}`)
      assert.ok(existsSync(join(publicDir, ill.src)), `missing ${ill.src}`)
    }
  })

  it("pins the published numbers", () => {
    const [sift, pour, whisk] = PREP_METHODS.usucha.steps
    assert.equal(sift.grams, 2)
    assert.equal(pour.waterMl, 70)
    assert.equal(pour.tempC, 75)
    assert.deepEqual(whisk.seconds, [15, 20])

    const [ksift, kpour] = PREP_METHODS.koicha.steps
    assert.equal(ksift.grams, 4)
    assert.deepEqual(kpour.waterMl, [30, 40])
    assert.equal(kpour.tempC, 70)

    const latte = PREP_METHODS["matcha-latte"].steps
    assert.deepEqual(latte[0].grams, [2, 3])
    assert.equal(latte[1].waterMl, 40)
    assert.equal(latte[1].tempC, 75)
    assert.equal(latte[2].milkMl, 180)

    const hoji = PREP_METHODS["hojicha-latte"].steps
    assert.deepEqual(hoji[0].grams, [2, 3])
    assert.equal(hoji[1].waterMl, 30)
    assert.equal(hoji[1].tempC, 80)
    assert.equal(hoji[2].milkMl, 150)
  })
})

describe("formatting helpers", () => {
  it("formatRange", () => {
    assert.equal(formatRange(2, "g"), "2 g")
    assert.equal(formatRange([15, 20], "s"), "15–20 s")
  })

  it("cToF rounds to whole degrees", () => {
    assert.equal(cToF(75), 167)
    assert.equal(cToF(70), 158)
    assert.equal(cToF(80), 176)
  })

  it("formatTemp", () => {
    assert.equal(formatTemp(75), "75°C / 167°F")
  })
})

describe("phase 2 method data", () => {
  const all = PREP_METHOD_ORDER.map((id) => PREP_METHODS[id])

  it("every method has 2-3 faq entries and at least 2 troubleshooting entries", () => {
    for (const m of all) {
      assert.ok(m.faq.length >= 2 && m.faq.length <= 3, `${m.id} faq`)
      assert.ok(m.troubleshooting.length >= 2, `${m.id} troubleshooting`)
      for (const { q, a } of [...m.faq, ...m.troubleshooting]) {
        assert.ok(q.trim().length > 0 && a.trim().length > 0)
      }
    }
  })

  it("has ISO totalTime and a recipeYield", () => {
    for (const m of all) {
      assert.match(m.totalTime, /^PT\d+M$/)
      assert.ok(m.recipeYield.length > 0)
    }
    assert.equal(PREP_METHODS.usucha.totalTime, "PT2M")
    assert.equal(PREP_METHODS.koicha.recipeYield, "1 bowl")
    assert.equal(PREP_METHODS["iced-matcha"].recipeYield, "1 glass")
    assert.equal(PREP_METHODS["matcha-latte"].recipeYield, "1 cup")
  })

  it("related has two distinct existing ids excluding itself", () => {
    for (const m of all) {
      assert.equal(m.related.length, 2)
      assert.notEqual(m.related[0], m.related[1])
      for (const id of m.related) {
        assert.ok(id in PREP_METHODS)
        assert.notEqual(id, m.id)
      }
    }
    assert.deepEqual(PREP_METHODS.usucha.related, ["koicha", "iced-matcha"])
    assert.deepEqual(PREP_METHODS["hojicha-latte"].related, ["matcha-latte", "usucha"])
  })

  it("gradeLevels agree with bestWith", () => {
    for (const m of all) {
      assert.ok(m.gradeLevels.length > 0)
      for (const level of m.gradeLevels) {
        assert.ok(m.bestWith.includes(`0${level}`), `${m.id} ${level}`)
      }
      const codes = m.bestWith.match(/0\d/g) ?? []
      assert.equal(codes.length, m.gradeLevels.length)
    }
  })

  it("wires the new step illustrations", () => {
    const step = (id: keyof typeof PREP_METHODS, title: string) =>
      PREP_METHODS[id].steps.find((s) => s.title === title)!
    assert.equal(step("koicha", "Knead").illustration, PREP_ILLUSTRATIONS.koichaKnead)
    assert.equal(step("iced-matcha", "Pour over ice").illustration, PREP_ILLUSTRATIONS.icedPour)
    assert.equal(step("matcha-latte", "Add milk").illustration, PREP_ILLUSTRATIONS.latteMilk)
    assert.equal(step("hojicha-latte", "Make a paste").illustration, PREP_ILLUSTRATIONS.hojichaWhisk)
    assert.equal(step("hojicha-latte", "Sift").illustration, undefined)
  })

  it("all illustrations are webp under /images/brew/ with alt text", () => {
    for (const { src, alt } of Object.values(PREP_ILLUSTRATIONS)) {
      assert.ok(src.startsWith("/images/brew/") && src.endsWith(".webp"), src)
      assert.ok(alt.trim().length > 0)
    }
    for (const key of ["koichaKnead", "icedPour", "latteMilk", "hojichaWhisk", "toolsCare", "diancha"]) {
      assert.ok(key in PREP_ILLUSTRATIONS, key)
    }
  })

  it("isPrepMethodId and methodPath", () => {
    assert.equal(isPrepMethodId("koicha"), true)
    assert.equal(isPrepMethodId("hojicha-latte"), true)
    assert.equal(isPrepMethodId("tools"), false)
    assert.equal(isPrepMethodId(""), false)
    assert.equal(isPrepMethodId("constructor"), false)
    assert.equal(methodPath("iced-matcha"), "/brew/iced-matcha")
  })

  it("methodsForGradeLevel", () => {
    const ids = (n: number) => methodsForGradeLevel(n).map((m) => m.id)
    assert.deepEqual(ids(5), ["koicha"])
    assert.deepEqual(ids(6), ["hojicha-latte"])
    assert.deepEqual(ids(2), ["iced-matcha", "matcha-latte"])
    assert.deepEqual(ids(99), [])
  })

  it("copy guard: no banned words in faq or troubleshooting", () => {
    const banned = /organic|detox|health|antioxidant|energy|\bmg\b/i
    for (const m of all) {
      for (const { q, a } of [...m.faq, ...m.troubleshooting]) {
        assert.doesNotMatch(`${q} ${a}`, banned, `${m.id}: ${q}`)
      }
    }
  })
})
