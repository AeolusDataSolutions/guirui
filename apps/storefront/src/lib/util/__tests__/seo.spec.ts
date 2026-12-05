import { afterEach, describe, expect, it, vi } from "vitest"
import type { HttpTypes } from "@medusajs/types"
import {
  buildAlternates,
  buildOrganizationJsonLd,
  buildProductJsonLd,
  canonicalUrl,
} from "../seo"

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("canonicalUrl", () => {
  it("defaults to us and normalizes leading/trailing slashes", () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", "https://guiruimatcha.com/")
    expect(canonicalUrl()).toBe("https://guiruimatcha.com/us")
    expect(canonicalUrl("/store")).toBe("https://guiruimatcha.com/us/store")
    expect(canonicalUrl("products/x/")).toBe(
      "https://guiruimatcha.com/us/products/x"
    )
  })

  it("uses explicit country code and falls back on invalid codes", () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", "https://guiruimatcha.com")
    expect(canonicalUrl("/products/ceremonial-matcha", "ca")).toBe(
      "https://guiruimatcha.com/ca/products/ceremonial-matcha"
    )
    expect(canonicalUrl("/faq", "CA")).toBe("https://guiruimatcha.com/ca/faq")
    expect(canonicalUrl("/faq", "invalid")).toBe(
      "https://guiruimatcha.com/us/faq"
    )
  })
})

describe("buildAlternates", () => {
  it("builds self-referencing canonicals and hreflang alternates for us and ca", () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", "https://guiruimatcha.com")

    expect(buildAlternates("/products/ceremonial-matcha", "ca")).toEqual({
      canonical: "https://guiruimatcha.com/ca/products/ceremonial-matcha",
      languages: {
        "en-US": "https://guiruimatcha.com/us/products/ceremonial-matcha",
        "en-CA": "https://guiruimatcha.com/ca/products/ceremonial-matcha",
        "x-default": "https://guiruimatcha.com/us/products/ceremonial-matcha",
      },
    })

    expect(buildAlternates("", "us")).toEqual({
      canonical: "https://guiruimatcha.com/us",
      languages: {
        "en-US": "https://guiruimatcha.com/us",
        "en-CA": "https://guiruimatcha.com/ca",
        "x-default": "https://guiruimatcha.com/us",
      },
    })
  })
})

describe("buildProductJsonLd", () => {
  it("uses regional URLs, ?v_id= for non-default variants, and CAD pricing", () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", "https://guiruimatcha.com")

    const product = {
      handle: "ceremonial-matcha",
      title: "Ceremonial Matcha",
      description: "First-harvest matcha from Fanjing Mountain.",
      thumbnail: "https://guiruimatcha.com/images/products/matcha.webp",
      variants: [
        {
          id: "var_tin",
          sku: "GR-CM-T30",
          title: "30 g Tin",
          manage_inventory: false,
          metadata: { format: "tin" },
          calculated_price: { calculated_amount: 52, currency_code: "cad" },
        },
        {
          id: "var_refill",
          sku: "GR-CM-R30",
          title: "30 g Refill",
          manage_inventory: true,
          inventory_quantity: 5,
          metadata: { format: "refill" },
          calculated_price: { calculated_amount: 39, currency_code: "cad" },
        },
        {
          id: "var_sticks",
          sku: "GR-CM-S12",
          title: "12 Sticks",
          manage_inventory: true,
          inventory_quantity: 0,
          metadata: { format: "sticks" },
          calculated_price: { calculated_amount: 42, currency_code: "cad" },
        },
      ],
    } as unknown as HttpTypes.StoreProduct

    const jsonLd = buildProductJsonLd(product, "ca")
    expect(jsonLd.url).toBe(
      "https://guiruimatcha.com/ca/products/ceremonial-matcha"
    )
    expect(jsonLd.offers).toEqual([
      {
        "@type": "Offer",
        sku: "GR-CM-T30",
        name: "30 g Tin",
        price: 52,
        priceCurrency: "CAD",
        availability: "https://schema.org/InStock",
        url: "https://guiruimatcha.com/ca/products/ceremonial-matcha",
      },
      {
        "@type": "Offer",
        sku: "GR-CM-R30",
        name: "30 g Refill",
        price: 39,
        priceCurrency: "CAD",
        availability: "https://schema.org/InStock",
        url: "https://guiruimatcha.com/ca/products/ceremonial-matcha?v_id=var_refill",
      },
      {
        "@type": "Offer",
        sku: "GR-CM-S12",
        name: "12 Sticks",
        price: 42,
        priceCurrency: "CAD",
        availability: "https://schema.org/OutOfStock",
        url: "https://guiruimatcha.com/ca/products/ceremonial-matcha?v_id=var_sticks",
      },
    ])
  })

  it("omits ?v_id= on single-variant products", () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", "https://guiruimatcha.com")

    const single = {
      handle: "ritual-preparation-set",
      title: "Ritual Preparation Set",
      variants: [
        {
          id: "var_set",
          sku: "GR-SET-RP",
          title: "Default",
          manage_inventory: false,
          calculated_price: { calculated_amount: 79, currency_code: "usd" },
        },
      ],
    } as unknown as HttpTypes.StoreProduct

    const jsonLd = buildProductJsonLd(single, "us")
    expect(jsonLd.offers).toEqual([
      {
        "@type": "Offer",
        sku: "GR-SET-RP",
        name: "Default",
        price: 79,
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
        url: "https://guiruimatcha.com/us/products/ritual-preparation-set",
      },
    ])
  })
})

describe("buildOrganizationJsonLd", () => {
  it("links wholesale and filters NEXT_PUBLIC_SAME_AS_URLS safely", () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", "https://guiruimatcha.com")
    vi.stubEnv("NEXT_PUBLIC_WHOLESALE_URL", "https://wholesale.guiruimatcha.com/")
    vi.stubEnv(
      "NEXT_PUBLIC_SAME_AS_URLS",
      [
        "https://instagram.com/guiruimatcha",
        "http://insecure.example/x",
        "https://user:pass@evil.example/a",
        "https://guiruimatcha.com/about",
        "https://wholesale.guiruimatcha.com",
        "not-a-url",
        "https://www.youtube.com/@guiruimatcha",
      ].join(", ")
    )

    const org = buildOrganizationJsonLd()
    expect(org.url).toBe("https://guiruimatcha.com")
    expect(org.sameAs).toEqual([
      "https://wholesale.guiruimatcha.com",
      "https://instagram.com/guiruimatcha",
      "https://www.youtube.com/@guiruimatcha",
    ])
  })
})
