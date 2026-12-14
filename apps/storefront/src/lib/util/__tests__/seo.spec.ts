import { afterEach, describe, expect, it, vi } from "vitest"
import type { HttpTypes } from "@medusajs/types"
import { JOURNAL_ARTICLES } from "@lib/journal/articles"
import { PREP_METHOD_ORDER, PREP_METHODS } from "@lib/preparation"
import {
  HOME_META_DESCRIPTION,
  buildAlternates,
  buildOpenGraph,
  buildOrganizationJsonLd,
  buildProductJsonLd,
  buildProductMetaDescription,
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
          calculated_price: { calculated_amount: 45, currency_code: "cad" },
        },
        {
          id: "var_refill",
          sku: "GR-CM-R30",
          title: "30 g Refill",
          manage_inventory: true,
          inventory_quantity: 5,
          metadata: { format: "refill" },
          calculated_price: { calculated_amount: 35, currency_code: "cad" },
        },
        {
          id: "var_sold_out",
          sku: "GR-CM-X00",
          title: "Sold-out format",
          manage_inventory: true,
          inventory_quantity: 0,
          metadata: { format: "tin" },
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
        price: 45,
        priceCurrency: "CAD",
        availability: "https://schema.org/InStock",
        url: "https://guiruimatcha.com/ca/products/ceremonial-matcha",
      },
      {
        "@type": "Offer",
        sku: "GR-CM-R30",
        name: "30 g Refill",
        price: 35,
        priceCurrency: "CAD",
        availability: "https://schema.org/InStock",
        url: "https://guiruimatcha.com/ca/products/ceremonial-matcha?v_id=var_refill",
      },
      {
        "@type": "Offer",
        sku: "GR-CM-X00",
        name: "Sold-out format",
        price: 42,
        priceCurrency: "CAD",
        availability: "https://schema.org/OutOfStock",
        url: "https://guiruimatcha.com/ca/products/ceremonial-matcha?v_id=var_sold_out",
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

describe("buildOpenGraph and meta descriptions", () => {
  it("builds complete Open Graph tags with absolute URL and default image", () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", "https://guiruimatcha.com")

    const og = buildOpenGraph({
      title: "Contact | Guirui Matcha",
      description: "Test description for contact page.",
      path: "/contact",
      countryCode: "ca",
    })

    expect(og).toEqual({
      siteName: "Guirui Matcha",
      type: "website",
      title: "Contact | Guirui Matcha",
      description: "Test description for contact page.",
      url: "https://guiruimatcha.com/ca/contact",
      images: [
        {
          url: "/opengraph-image.jpg",
          width: 1200,
          height: 630,
          alt: "Guirui Matcha",
        },
      ],
    })
  })

  it("keeps short product descriptions inside 110-160 characters", () => {
    const hojicha = buildProductMetaDescription({
      title: "Roasted Hojicha",
      description: "Slow-roasted green tea with a toasty, caramel-sweet finish.",
      metadata: { kind: "hojicha" },
    })
    const ritualSet = buildProductMetaDescription({
      title: "Ritual Preparation Set",
      description:
        "A pouring chawan, bamboo whisk, ceramic whisk stand, and bamboo spoon for preparing matcha.",
      metadata: {},
    })

    expect(hojicha.length).toBeGreaterThanOrEqual(110)
    expect(hojicha.length).toBeLessThanOrEqual(160)
    expect(ritualSet.length).toBeGreaterThanOrEqual(110)
    expect(ritualSet.length).toBeLessThanOrEqual(160)
  })

  it("keeps home, brew, and journal meta descriptions inside 110-160 characters", () => {
    expect(HOME_META_DESCRIPTION.length).toBeGreaterThanOrEqual(110)
    expect(HOME_META_DESCRIPTION.length).toBeLessThanOrEqual(160)

    for (const id of PREP_METHOD_ORDER) {
      const desc = PREP_METHODS[id].metaDescription
      expect(desc.length, id).toBeGreaterThanOrEqual(110)
      expect(desc.length, id).toBeLessThanOrEqual(160)
    }

    for (const article of JOURNAL_ARTICLES) {
      const desc = article.metaDescription
      expect(desc.length, article.slug).toBeGreaterThanOrEqual(110)
      expect(desc.length, article.slug).toBeLessThanOrEqual(160)
    }
  })
})
