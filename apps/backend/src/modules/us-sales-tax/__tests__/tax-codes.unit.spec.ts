import { DEFAULT, SHIPPING, taxCodeForProduct } from "../tax-codes"

const TEA = "txcd_41050008"
const BUNDLE = "txcd_40050006"
const GENERAL = "txcd_99999999"

describe("tax code constants", () => {
  it("uses the Stripe codes for shipping and unknown products", () => {
    expect(SHIPPING).toBe("txcd_92010001")
    expect(DEFAULT).toBe(GENERAL)
  })
})

describe("taxCodeForProduct", () => {
  it.each([
    "01-mist-matcha",
    "02-dew-matcha",
    "03-grove-matcha",
    "04-ridge-matcha",
    "05-summit-matcha",
    "06-ember-hojicha",
    "ceremonial-matcha",
    "roasted-hojicha",
    "mist-matcha-1kg",
    "dew-matcha-1kg",
    "grove-matcha-1kg",
    "ridge-matcha-1kg",
    "summit-matcha-1kg",
    "ember-hojicha-1kg",
  ])("maps %s to tea leaves", (handle) => {
    expect(taxCodeForProduct({ handle, productType: "Tea" })).toBe(TEA)
  })

  it("maps the flight to tea leaves", () => {
    expect(taxCodeForProduct({ handle: "fanjingshan-flight" })).toBe(TEA)
  })

  it("maps the ritual starter to the food/TPP bundle code", () => {
    expect(taxCodeForProduct({ handle: "ritual-starter" })).toBe(BUNDLE)
  })

  it.each(["whisk-and-bowl-set", "ritual-preparation-set", "bamboo-whisk"])(
    "maps %s to general tangible goods", (handle) => {
      expect(taxCodeForProduct({ handle })).toBe(GENERAL)
    },
  )

  it("falls back to the default for unknown, empty or missing handles", () => {
    expect(taxCodeForProduct({ handle: "mystery-product" })).toBe(DEFAULT)
    expect(taxCodeForProduct({ handle: "" })).toBe(DEFAULT)
    expect(taxCodeForProduct({ handle: null })).toBe(DEFAULT)
    expect(taxCodeForProduct({ handle: undefined, productType: null })).toBe(DEFAULT)
  })

  it("requires a tea suffix for regular and 1 kg products", () => {
    expect(taxCodeForProduct({ handle: "matcha" })).toBe(DEFAULT)
    expect(taxCodeForProduct({ handle: "matcha-whisk" })).toBe(DEFAULT)
    expect(taxCodeForProduct({ handle: "iced-matcha-latte-kit" })).toBe(DEFAULT)
    expect(taxCodeForProduct({ handle: "kitchen-tools-1kg" })).toBe(DEFAULT)
  })

  it("ignores case and surrounding whitespace in the handle", () => {
    expect(taxCodeForProduct({ handle: "  01-Mist-Matcha " })).toBe(TEA)
    expect(taxCodeForProduct({ handle: "RITUAL-STARTER" })).toBe(BUNDLE)
  })
})
