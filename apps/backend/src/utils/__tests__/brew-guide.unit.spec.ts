import { brewGuidePath, brewMethodFor } from "../brew-guide"

// Metadata shaped like the catalog seed (src/scripts/guirui-catalog.ts).
const mist = { grade_level: 1, kind: "matcha", use: ["latte", "baking"] }
const dew = { grade_level: 2, kind: "matcha", use: ["latte", "usucha"] }
const grove = { grade_level: 3, kind: "matcha", use: ["usucha"] }
const ridge = { grade_level: 4, kind: "matcha", use: ["usucha", "koicha"] }
const summit = { grade_level: 5, kind: "matcha", use: ["koicha", "usucha"] }
const ember = { grade_level: 6, kind: "hojicha", use: ["latte", "baking"] }
const flight = { kind: "flight", contents: ["01 Mist (20g)"] }
const teaware = { kind: "teaware", care: "Rinse with warm water only." }
const bundle = { kind: "bundle", bundle: "ritual-starter" }

describe("brewMethodFor", () => {
  it.each([
    ["01 Mist", mist, "matcha-latte"],
    ["02 Dew", dew, "matcha-latte"],
    ["03 Grove", grove, "usucha"],
    ["04 Ridge", ridge, "usucha"],
    ["05 Summit", summit, "koicha"],
    ["06 Ember", ember, "hojicha-latte"],
  ])("maps %s", (_name, metadata, expected) => {
    expect(brewMethodFor(metadata)).toBe(expected)
  })

  it("returns null for the flight, teaware, bundles and missing metadata", () => {
    expect(brewMethodFor(flight)).toBeNull()
    expect(brewMethodFor(teaware)).toBeNull()
    expect(brewMethodFor(bundle)).toBeNull()
    expect(brewMethodFor(null)).toBeNull()
    expect(brewMethodFor(undefined)).toBeNull()
    expect(brewMethodFor({})).toBeNull()
  })

  it("defaults a matcha grade with no mappable use to usucha", () => {
    expect(brewMethodFor({ kind: "matcha", use: ["baking"] })).toBe("usucha")
    expect(brewMethodFor({ kind: "matcha", use: [] })).toBe("usucha")
    expect(brewMethodFor({ kind: "matcha" })).toBe("usucha")
  })

  it("skips unmappable entries before the first mappable one", () => {
    expect(brewMethodFor({ kind: "matcha", use: ["baking", "koicha"] })).toBe("koicha")
  })

  it("tolerates a JSON string or comma separated string for use", () => {
    expect(brewMethodFor({ kind: "matcha", use: '["koicha","usucha"]' })).toBe("koicha")
    expect(brewMethodFor({ kind: "matcha", use: "baking, latte" })).toBe("matcha-latte")
  })

  it("ignores non-string use entries and unknown kinds", () => {
    expect(brewMethodFor({ kind: "matcha", use: [1, null, "koicha"] })).toBe("koicha")
    expect(brewMethodFor({ kind: "mystery", use: ["usucha"] })).toBeNull()
  })
})

describe("brewGuidePath", () => {
  it("returns the method page or the hub", () => {
    expect(brewGuidePath(summit)).toBe("/brew/koicha")
    expect(brewGuidePath(ember)).toBe("/brew/hojicha-latte")
    expect(brewGuidePath(teaware)).toBe("/brew")
    expect(brewGuidePath(null)).toBe("/brew")
  })
})
