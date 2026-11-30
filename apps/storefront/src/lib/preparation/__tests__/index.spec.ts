import { describe, expect, it } from "vitest"

import { PREP_METHODS, methodsForProduct, productsForMethod } from "../index"

const matcha = {
  handle: "ceremonial-matcha",
  metadata: { kind: "matcha", use: ["usucha", "latte"] },
}
const hojicha = {
  handle: "roasted-hojicha",
  metadata: { kind: "hojicha", use: ["latte", "baking"] },
}
const teaware = { handle: "bamboo-whisk", metadata: { kind: "teaware" } }

describe("methodsForProduct", () => {
  it("recommends usucha and lattes for Ceremonial Matcha", () => {
    const recommendations = methodsForProduct(matcha).filter(({ recommended }) => recommended)
    expect(recommendations.map(({ method }) => method.id)).toEqual(["usucha", "matcha-latte"])
  })

  it("recommends only the hojicha latte for Roasted Hojicha", () => {
    expect(methodsForProduct(hojicha)).toEqual([
      { method: PREP_METHODS["hojicha-latte"], recommended: true },
    ])
  })

  it("returns no tea methods for teaware or missing metadata", () => {
    expect(methodsForProduct(teaware)).toEqual([])
    expect(methodsForProduct({ metadata: null })).toEqual([])
  })

  it("re-exports the method data and helpers", async () => {
    const mod = await import("../index")
    expect(mod.PREP_METHODS.usucha.name).toBe("Usucha")
    expect(mod.formatTemp(75)).toBe("75°C / 167°F")
  })
})

describe("productsForMethod", () => {
  const catalog = [teaware, hojicha, matcha, { ...matcha, handle: "wholesale-tea" }]

  it("keeps the retail tea matching each method", () => {
    expect(productsForMethod(catalog, PREP_METHODS.usucha)).toEqual([matcha])
    expect(productsForMethod(catalog, PREP_METHODS.koicha)).toEqual([matcha])
    expect(productsForMethod(catalog, PREP_METHODS["hojicha-latte"])).toEqual([hojicha])
  })

  it("returns nothing when no product matches", () => {
    expect(productsForMethod([teaware, hojicha], PREP_METHODS.usucha)).toEqual([])
  })
})
