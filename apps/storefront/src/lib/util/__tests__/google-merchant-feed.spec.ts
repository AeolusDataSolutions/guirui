import type { HttpTypes } from "@medusajs/types"
import { afterEach, describe, expect, it, vi } from "vitest"
import {
  buildMerchantFeedItems,
  escapeXml,
  parseFeedScope,
  renderMerchantFeedXml,
} from "../google-merchant-feed"

afterEach(() => {
  vi.unstubAllEnvs()
})

function makeCatalog(currency: "usd" | "cad"): HttpTypes.StoreProduct[] {
  const mult = currency === "usd" ? 1 : 1.4
  const price = (usd: number, cad: number) => ({
    calculated_amount: currency === "usd" ? usd : cad,
    currency_code: currency,
  })

  return [
    {
      id: "prod_legacy",
      handle: "01-mist-matcha",
      title: "01 Mist",
      description: "Legacy grade",
      thumbnail: "https://guiruimatcha.com/images/legacy.webp",
      variants: [
        {
          id: "var_legacy",
          sku: "OLD-01",
          calculated_price: price(30, 42),
        },
      ],
    },
    {
      id: "prod_matcha",
      handle: "ceremonial-matcha",
      title: "Ceremonial Matcha",
      description: "First-harvest matcha, creamy and sweet & bright.",
      thumbnail: "https://guiruimatcha.com/images/products/guirui-tin-cutout.webp",
      images: [
        { url: "https://guiruimatcha.com/images/products/guirui-tin-and-refill-cutout.webp" },
      ],
      metadata: { kind: "matcha" },
      variants: [
        {
          id: "var_cm_tin",
          sku: "GR-CM-T30",
          title: "Refillable Tin + 30g Refill",
          weight: 120,
          manage_inventory: true,
          inventory_quantity: 10,
          metadata: {
            format: "tin",
            packaging: "Brushed steel tin with sealed refill.",
          },
          calculated_price: price(38, 52),
        },
        {
          id: "var_cm_sticks",
          sku: "GR-CM-S12",
          title: "12 Sticks",
          weight: 60,
          manage_inventory: true,
          inventory_quantity: 0,
          thumbnail: "https://guiruimatcha.com/images/products/guirui-sticks-cutout.webp",
          metadata: { format: "sticks" },
          calculated_price: price(30, 42),
        },
        {
          id: "var_cm_refill",
          sku: "GR-CM-R30",
          title: "30g Refill",
          weight: 55,
          manage_inventory: false,
          metadata: { format: "refill" },
          calculated_price: price(28, 39),
        },
      ],
    },
    {
      id: "prod_hojicha",
      handle: "roasted-hojicha",
      title: "Roasted Hojicha",
      description: "Slow-roasted green tea powder.",
      thumbnail: "https://guiruimatcha.com/images/products/guirui-tin-cutout.webp",
      metadata: { kind: "hojicha" },
      variants: [
        {
          id: "var_hj_tin",
          sku: "GR-HJ-T30",
          title: "Refillable Tin + 30g Refill",
          weight: 120,
          manage_inventory: false,
          metadata: { format: "tin" },
          calculated_price: price(22, 30),
        },
        {
          id: "var_hj_sticks",
          sku: "GR-HJ-S12",
          title: "12 Sticks",
          weight: 60,
          manage_inventory: false,
          thumbnail: "https://guiruimatcha.com/images/products/guirui-sticks-cutout.webp",
          metadata: { format: "sticks" },
          calculated_price: price(18, 25),
        },
        {
          id: "var_hj_refill",
          sku: "GR-HJ-R30",
          title: "30g Refill",
          weight: 55,
          manage_inventory: false,
          metadata: { format: "refill" },
          calculated_price: price(18, 25),
        },
      ],
    },
    {
      id: "prod_set",
      handle: "ritual-preparation-set",
      title: "Ritual Preparation Set",
      description: "Chawan, whisk, stand and spoon.",
      thumbnail: "/images/products/ritual-preparation-set-hero-cutout.webp",
      metadata: { kind: "teaware" },
      variants: [
        {
          id: "var_set",
          sku: "GR-SET-RP",
          title: "Default",
          weight: Math.round(900 * (mult > 0 ? 1 : 1)),
          manage_inventory: false,
          calculated_price: price(79, 109),
        },
      ],
    },
  ] as unknown as HttpTypes.StoreProduct[]
}

describe("parseFeedScope", () => {
  it("defaults to pilot and accepts all", () => {
    expect(parseFeedScope(undefined)).toBe("pilot")
    expect(parseFeedScope(null)).toBe("pilot")
    expect(parseFeedScope("other")).toBe("pilot")
    expect(parseFeedScope("ALL")).toBe("all")
  })
})

describe("buildMerchantFeedItems", () => {
  it("emits the 3 default US pilot offers with accurate links, prices, and shipping", () => {
    const items = buildMerchantFeedItems({
      products: makeCatalog("usd"),
      countryCode: "us",
      baseUrl: "https://guiruimatcha.com",
      scope: "pilot",
    })

    expect(items.map((item) => item.id)).toEqual([
      "GR-CM-T30",
      "GR-HJ-T30",
      "GR-SET-RP",
    ])
    expect(items[0]).toMatchObject({
      id: "GR-CM-T30",
      itemGroupId: "ceremonial-matcha",
      title: "Ceremonial Matcha — Refillable Tin + 30g Refill",
      link: "https://guiruimatcha.com/us/products/ceremonial-matcha",
      price: "38.00 USD",
      availability: "in_stock",
      identifierExists: false,
      mpn: "GR-CM-T30",
      productType: "Tea > Matcha",
      shippingWeight: "120 g",
      shipping: {
        country: "US",
        service: "Standard Shipping",
        price: "5.00 USD",
      },
    })
    expect(items[0].description).toContain("Fanjing Mountain")
    expect(items[2]).toMatchObject({
      id: "GR-SET-RP",
      title: "Ritual Preparation Set",
      link: "https://guiruimatcha.com/us/products/ritual-preparation-set",
      imageLink:
        "https://guiruimatcha.com/images/products/ritual-preparation-set-hero-cutout.webp",
      price: "79.00 USD",
      productType: "Teaware > Matcha Preparation Sets",
      shipping: {
        country: "US",
        service: "Standard Shipping",
        price: "0.00 USD",
      },
    })
    expect(items[2].itemGroupId).toBeUndefined()
  })

  it("emits the 3 default CA pilot offers in CAD with /ca links", () => {
    const items = buildMerchantFeedItems({
      products: makeCatalog("cad"),
      countryCode: "ca",
      baseUrl: "https://guiruimatcha.com",
      scope: "pilot",
    })

    expect(items.map((item) => item.price)).toEqual([
      "52.00 CAD",
      "30.00 CAD",
      "109.00 CAD",
    ])
    expect(items[0].link).toBe(
      "https://guiruimatcha.com/ca/products/ceremonial-matcha"
    )
    expect(items[0].shipping).toEqual({
      country: "CA",
      service: "Standard Shipping",
      price: "7.00 CAD",
    })
    expect(items[2].shipping).toEqual({
      country: "CA",
      service: "Standard Shipping",
      price: "0.00 CAD",
    })
  })

  it("emits all 7 variants in scope=all with ?v_id= links on the parent product", () => {
    const items = buildMerchantFeedItems({
      products: makeCatalog("usd"),
      countryCode: "us",
      baseUrl: "https://guiruimatcha.com",
      scope: "all",
    })

    expect(items).toHaveLength(7)
    const sticks = items.find((item) => item.id === "GR-CM-S12")
    expect(sticks).toMatchObject({
      availability: "out_of_stock",
      link: "https://guiruimatcha.com/us/products/ceremonial-matcha?v_id=var_cm_sticks",
      price: "30.00 USD",
    })

    const refill = items.find((item) => item.id === "GR-CM-R30")
    expect(refill).toMatchObject({
      title: "Ceremonial Matcha Refill — 30 g Sealed Refill Cartridge",
      link: "https://guiruimatcha.com/us/products/ceremonial-matcha?v_id=var_cm_refill",
      imageLink:
        "https://guiruimatcha.com/images/products/guirui-refill-cutout.webp?finish=matte-white-studio-v2",
      price: "28.00 USD",
    })
  })

  it("emits gtin and identifierExists=true when a valid barcode is present", () => {
    const catalog = makeCatalog("usd")
    const tin = catalog[1].variants![0] as unknown as Record<string, unknown>
    tin.barcode = "012345678905"

    const items = buildMerchantFeedItems({
      products: catalog,
      countryCode: "us",
      baseUrl: "https://guiruimatcha.com",
      scope: "pilot",
    })

    expect(items[0].gtin).toBe("012345678905")
    expect(items[0].identifierExists).toBe(true)
  })
})

describe("renderMerchantFeedXml", () => {
  it("escapes XML special characters and passes brand-claims copy guard", () => {
    const items = buildMerchantFeedItems({
      products: makeCatalog("usd"),
      countryCode: "us",
      baseUrl: "https://guiruimatcha.com",
      scope: "pilot",
    })

    const xml = renderMerchantFeedXml({
      items,
      countryCode: "us",
      baseUrl: "https://guiruimatcha.com",
      scope: "pilot",
    })

    expect(xml).toContain('xmlns:g="http://base.google.com/ns/1.0"')
    expect(xml).toContain("sweet &amp; bright.")
    expect(xml).toContain("<g:identifier_exists>false</g:identifier_exists>")
    expect(xml).not.toMatch(/\borganic\b/i)
    expect(xml).not.toMatch(/stone[-\s]?(?:milled|ground)/i)
    expect(xml).not.toMatch(/lab[-\s]?tested/i)
    expect(xml).not.toMatch(/\b(?:uji|japanese)\b/i)

    expect(escapeXml(`a & b < c > "d" 'e'`)).toBe(
      "a &amp; b &lt; c &gt; &quot;d&quot; &apos;e&apos;"
    )
  })
})
