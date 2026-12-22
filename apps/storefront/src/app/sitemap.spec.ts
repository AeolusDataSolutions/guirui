import { beforeEach, describe, expect, it, vi } from "vitest"

const mockEntries = vi.hoisted(() => ({
  listSitemapCountryCodes: vi.fn(),
  listSitemapProducts: vi.fn(),
  listSitemapCollections: vi.fn(),
  listSitemapCategories: vi.fn(),
}))

vi.mock("@lib/data/sitemap-entries", () => mockEntries)

import sitemap from "./sitemap"

describe("storefront sitemap", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", "https://guiruimatcha.com")
    mockEntries.listSitemapCountryCodes.mockResolvedValue(["us", "ca"])
    mockEntries.listSitemapProducts.mockResolvedValue([
      { handle: "ceremonial-matcha", hasRefill: true },
      { handle: "roasted-hojicha", hasRefill: true },
      { handle: "ritual-preparation-set" },
    ])
    mockEntries.listSitemapCollections.mockResolvedValue([
      { handle: "tea" },
      { handle: "the-ladder" },
      { handle: "sets" },
    ])
    mockEntries.listSitemapCategories.mockResolvedValue([
      { handle: "matcha" },
    ])
  })

  it("dates editorial pages from the content in both regions", async () => {
    const entries = await sitemap()
    for (const region of ["us", "ca"]) {
      const lastModified = (path: string) =>
        entries.find((e) => e.url === `https://guiruimatcha.com/${region}/${path}`)?.lastModified
      expect(lastModified("brew/iced-hojicha-latte")).toEqual(new Date("2026-12-14"))
      expect(lastModified("journal/guizhou-matcha-old-tea-province")).toEqual(new Date("2026-12-07"))
      expect(lastModified("contact")).toBeUndefined()
    }
  })

  it("emits regional URLs with hreflang alternates, faq, contact, and refill pages", async () => {
    const entries = await sitemap()
    const urls = entries.map((entry) => entry.url)

    expect(urls).toContain("https://guiruimatcha.com/us")
    expect(urls).toContain("https://guiruimatcha.com/ca")
    expect(urls).toContain("https://guiruimatcha.com/us/faq")
    expect(urls).toContain("https://guiruimatcha.com/ca/faq")
    expect(urls).toContain("https://guiruimatcha.com/us/glossary")
    expect(urls).toContain("https://guiruimatcha.com/ca/glossary")
    expect(urls).toContain("https://guiruimatcha.com/us/contact")
    expect(urls).toContain("https://guiruimatcha.com/ca/contact")
    expect(urls).toContain("https://guiruimatcha.com/us/policies/privacy")
    expect(urls).toContain("https://guiruimatcha.com/ca/policies/privacy")
    expect(urls).toContain("https://guiruimatcha.com/us/policies/returns")
    expect(urls).toContain("https://guiruimatcha.com/ca/policies/returns")
    expect(urls).toContain("https://guiruimatcha.com/us/policies/shipping")
    expect(urls).toContain("https://guiruimatcha.com/ca/policies/shipping")
    expect(urls).toContain("https://guiruimatcha.com/us/policies/terms")
    expect(urls).toContain("https://guiruimatcha.com/ca/policies/terms")
    expect(urls).toContain(
      "https://guiruimatcha.com/us/products/ceremonial-matcha"
    )
    expect(urls).toContain(
      "https://guiruimatcha.com/ca/products/ceremonial-matcha"
    )
    // Refills are variants of the parent tea; they must not have their own
    // sitemap entries.
    expect(urls).not.toContain(
      "https://guiruimatcha.com/us/products/ceremonial-matcha-refill"
    )
    expect(urls).not.toContain(
      "https://guiruimatcha.com/ca/products/roasted-hojicha-refill"
    )
    expect(urls).toContain("https://guiruimatcha.com/us/collections/tea")
    expect(urls).toContain("https://guiruimatcha.com/ca/collections/tea")
    expect(urls).toContain("https://guiruimatcha.com/us/categories/matcha")
    expect(urls).toContain("https://guiruimatcha.com/ca/categories/matcha")

    expect(urls).not.toContain(
      "https://guiruimatcha.com/us/collections/the-ladder"
    )
    expect(urls).not.toContain("https://guiruimatcha.com/us/collections/sets")

    const caMatcha = entries.find(
      (entry) =>
        entry.url === "https://guiruimatcha.com/ca/products/ceremonial-matcha"
    )
    expect(caMatcha?.alternates?.languages).toEqual({
      "en-US": "https://guiruimatcha.com/us/products/ceremonial-matcha",
      "en-CA": "https://guiruimatcha.com/ca/products/ceremonial-matcha",
      "x-default": "https://guiruimatcha.com/us/products/ceremonial-matcha",
    })
  })
})
