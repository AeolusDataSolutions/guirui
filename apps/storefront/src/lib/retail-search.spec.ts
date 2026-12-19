import { describe, expect, it } from "vitest"

import {
  formatSearchPrice,
  matchRetailSearchProducts,
  type RetailSearchProduct,
} from "./retail-search"

const PRODUCTS: RetailSearchProduct[] = [
  {
    id: "prod_cm",
    title: "Ceremonial Matcha",
    subtitle: "Reserve ceremonial grade",
    handle: "ceremonial-matcha",
    thumbnail: null,
    description:
      "Our earliest, smallest spring harvest from Fanjing Mountain—single-cultivar, reserve ceremonial matcha milled to 5–10 µm.",
    variants: [
      {
        title: "Refillable Tin + 30g Refill",
        calculated_price: { calculated_amount: 45, currency_code: "cad" },
      },
      {
        title: "30g Refill",
        calculated_price: { calculated_amount: 35, currency_code: "cad" },
      },
    ],
  },
  {
    id: "prod_hj",
    title: "Light-Roast Hojicha",
    subtitle: "Lightly roasted green tea powder",
    handle: "roasted-hojicha",
    thumbnail: null,
    description:
      "High-mountain green tea from Fanjing Mountain, lightly roasted to a bright golden-green hue.",
    variants: [
      {
        title: "Refillable Tin + 30g Refill",
        calculated_price: { calculated_amount: 30, currency_code: "cad" },
      },
      {
        title: "30g Refill",
        calculated_price: { calculated_amount: 25, currency_code: "cad" },
      },
    ],
  },
  {
    id: "prod_set",
    title: "Ritual Preparation Set",
    subtitle: "Four tools for preparing matcha",
    handle: "ritual-preparation-set",
    thumbnail: null,
    description:
      "A pouring chawan, bamboo whisk, ceramic whisk stand, and bamboo spoon for preparing matcha.",
    variants: [
      {
        title: "Set",
        calculated_price: { calculated_amount: 99, currency_code: "cad" },
      },
    ],
  },
  {
    id: "prod_legacy",
    title: "01 Mist",
    subtitle: "Legacy matcha",
    handle: "01-mist-matcha",
    thumbnail: null,
    description: "Legacy matcha product.",
    variants: [],
  },
]

describe("matchRetailSearchProducts", () => {
  it("matches matcha and Ceremonial Matcha with Ceremonial Matcha first", () => {
    expect(matchRetailSearchProducts(PRODUCTS, "matcha")[0]?.handle).toBe(
      "ceremonial-matcha"
    )
    expect(
      matchRetailSearchProducts(PRODUCTS, "Ceremonial Matcha").map(
        (p) => p.handle
      )
    ).toEqual(["ceremonial-matcha"])
  })

  it("matches hojicha and roasted to Light-Roast Hojicha", () => {
    expect(
      matchRetailSearchProducts(PRODUCTS, "hojicha").map((p) => p.handle)
    ).toEqual(["roasted-hojicha"])
    expect(
      matchRetailSearchProducts(PRODUCTS, "roasted").map((p) => p.handle)
    ).toEqual(["roasted-hojicha"])
  })

  it("matches whisk, bowl, and set to Ritual Preparation Set", () => {
    expect(
      matchRetailSearchProducts(PRODUCTS, "whisk").map((p) => p.handle)
    ).toEqual(["ritual-preparation-set"])
    expect(
      matchRetailSearchProducts(PRODUCTS, "bowl").map((p) => p.handle)
    ).toEqual(["ritual-preparation-set"])
    expect(
      matchRetailSearchProducts(PRODUCTS, "set").map((p) => p.handle)
    ).toEqual(["ritual-preparation-set"])
  })

  it("excludes legacy non-retail products", () => {
    expect(matchRetailSearchProducts(PRODUCTS, "mist")).toEqual([])
  })

  it("returns empty for blank or unmatched queries", () => {
    expect(matchRetailSearchProducts(PRODUCTS, "   ")).toEqual([])
    expect(matchRetailSearchProducts(PRODUCTS, "espresso")).toEqual([])
  })
})

describe("formatSearchPrice", () => {
  it("formats single-price and range products in the region currency", () => {
    expect(formatSearchPrice(PRODUCTS[0], "cad")).toBe("From CA$35.00")
    expect(formatSearchPrice(PRODUCTS[2], "cad")).toBe("CA$99.00")
    expect(
      formatSearchPrice(
        {
          ...PRODUCTS[2],
          variants: [
            {
              title: "Set",
              calculated_price: { calculated_amount: 79, currency_code: "usd" },
            },
          ],
        },
        "usd"
      )
    ).toBe("$79.00")
  })
})
