import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { readContours, unwrap } from "./projection"

const source = readFileSync("public/images/guirui/fanjing-landscape.svg", "utf8")
const paths = readContours(source)

describe("engraving registration", () => {
  it("starts with just the 18 engraved strokes and their 511 original vertices", () => {
    const strokes = unwrap(paths, 800, 0).split("M").filter(d => d.includes("L"))
    expect(strokes).toHaveLength(18)
    expect(strokes.flatMap(d => d.split("L"))).toHaveLength(511)
    // First laser point (74.420, 37.000) in the orthographic tin render.
    const [x, y] = strokes[0].split("L")[0].split(",").map(Number)
    expect(x + 400 - 116).toBeCloseTo(125.368, 3)
    expect(y + 1660 - 24).toBeCloseTo(1731.206, 3)
  })

  it("lands on every original landscape vertex", () => {
    const original = Array.from(source.matchAll(/ d="([^"]+)"/g), m => m[1])
    expect(unwrap(paths, 20, 1)).toBe(original.join("").replaceAll(" ", ""))
  })
})
