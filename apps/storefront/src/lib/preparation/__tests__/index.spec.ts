import { describe, expect, it } from "vitest"

import { PREP_METHODS, methodsForProduct, productsForMethod } from "../index"

const ids = (p: Parameters<typeof methodsForProduct>[0]) =>
  methodsForProduct(p).map((s) => s.method.id)

describe("methodsForProduct", () => {
  it("recommends methods matching a matcha grade's uses", () => {
    const product = {
      metadata: { grade_level: 4, grade_name: "Ridge", kind: "matcha", use: ["usucha", "latte"] },
    }
    const result = methodsForProduct(product)
    expect(result.filter((s) => s.recommended).map((s) => s.method.id)).toEqual([
      "usucha",
      "matcha-latte",
    ])
  })

  it("returns the hojicha latte for a hojicha grade", () => {
    const product = {
      metadata: { grade_level: 1, grade_name: "Roast", kind: "hojicha", use: ["latte"] },
    }
    expect(ids(product)).toEqual(["hojicha-latte"])
  })

  it("gives flights and bundles the default methods", () => {
    expect(ids({ metadata: { kind: "flight" } })).toEqual(["usucha", "iced-matcha", "matcha-latte"])
    expect(ids({ metadata: { kind: "bundle" } })).toHaveLength(3)
  })

  it("returns nothing for teaware, unknown, or missing products", () => {
    expect(ids({ metadata: { kind: "teaware" } })).toEqual([])
    expect(ids({ metadata: {} })).toEqual([])
    expect(ids({ metadata: null })).toEqual([])
    expect(ids(null)).toEqual([])
    expect(ids(undefined)).toEqual([])
  })

  it("re-exports the method data and helpers", async () => {
    const mod = await import("../index")
    expect(mod.PREP_METHODS.usucha.name).toBe("Usucha")
    expect(mod.formatTemp(75)).toBe("75°C / 167°F")
  })
})

describe("productsForMethod", () => {
  const p = (level?: number) => ({ metadata: level ? { grade_level: level, kind: "matcha" } : {} })

  it("keeps products whose grade level suits the method, ordered by level", () => {
    const products = [p(4), p(1), p(3), p(5), p()]
    const result = productsForMethod(products, PREP_METHODS.usucha)
    expect(result.map((x) => x.metadata.grade_level)).toEqual([3, 4])
  })

  it("returns nothing when no product matches", () => {
    expect(productsForMethod([p(1), p()], PREP_METHODS.koicha)).toEqual([])
    expect(productsForMethod([], PREP_METHODS.koicha)).toEqual([])
  })

  it("does not mutate the input", () => {
    const products = [p(4), p(3)]
    productsForMethod(products, PREP_METHODS.usucha)
    expect(products.map((x) => x.metadata.grade_level)).toEqual([4, 3])
  })
})
