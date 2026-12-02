// @vitest-environment node
import { createRequire } from "node:module"
import type { NextConfig } from "next"
import { getRedirectUrl, unstable_getResponseFromNextConfig } from "next/experimental/testing/server"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

const origin = "https://retail.example"
const wholesale = "https://wholesale.example"
const require = createRequire(import.meta.url)
let nextConfig: NextConfig

beforeAll(() => {
  vi.stubEnv("NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY", "pk_test_redirects")
  vi.stubEnv("NEXT_PUBLIC_BASE_URL", origin)
  vi.stubEnv("NEXT_PUBLIC_WHOLESALE_URL", `${wholesale}/`)
  nextConfig = require("../../../../next.config.js")
})

afterAll(() => vi.unstubAllEnvs())

describe("retired retail routes", () => {
  it.each([
    ["/products/01-mist-matcha", "/products/ceremonial-matcha"],
    ["/products/02-dew-matcha", "/products/ceremonial-matcha"],
    ["/products/03-grove-matcha", "/products/ceremonial-matcha"],
    ["/products/04-ridge-matcha", "/products/ceremonial-matcha"],
    ["/products/05-summit-matcha", "/products/ceremonial-matcha"],
    ["/products/tin-and-refill", "/products/ceremonial-matcha"],
    ["/products/06-ember-hojicha", "/products/roasted-hojicha"],
    ["/products/whisk-and-bowl-set", "/products/ritual-preparation-set"],
    ["/products/ritual-starter", "/products/ritual-preparation-set"],
    ["/products/bamboo-whisk", "/products/ritual-preparation-set"],
    ["/products/fanjingshan-flight", "/#lineup"],
    ["/find-your-matcha", "/#lineup"],
    ["/collections/the-ladder", "/#lineup"],
    ["/collections/sets", "/#lineup"],
    ["/quality", "/origin"],
    ["/store", "/#lineup"],
  ])("permanently redirects %s to %s in each country", async (source, destination) => {
    for (const country of ["us", "ca"]) {
      const response = await unstable_getResponseFromNextConfig({
        url: `${origin}/${country}${source}?utm_source=bookmark`,
        nextConfig,
      })
      expect(response.status).toBe(308)
      expect(getRedirectUrl(response)).toBe(
        `${origin}/${country}${destination}?utm_source=bookmark`
      )
    }
  })

  it("keeps the new product and order routes available", async () => {
    for (const path of ["/us/products/ceremonial-matcha", "/ca/origin", "/us/order/order_1/confirmed"]) {
      const response = await unstable_getResponseFromNextConfig({ url: origin + path, nextConfig })
      expect(getRedirectUrl(response)).toBeNull()
    }
  })
})

describe("the Cafés page", () => {
  it.each([
    ["/cafes", "/"],
    ["/us/cafes", "/us"],
    ["/ca/cafes", "/ca"],
  ])("temporarily sends %s to the wholesale landing page", async (source, destination) => {
    const response = await unstable_getResponseFromNextConfig({
      url: `${origin}${source}?utm_source=qr`,
      nextConfig,
    })
    expect(response.status).toBe(307)
    expect(getRedirectUrl(response)).toBe(`${wholesale}${destination}?utm_source=qr`)
  })

  it("keeps the sample form on the retail site", async () => {
    const response = await unstable_getResponseFromNextConfig({
      url: `${origin}/us/cafes/samples`,
      nextConfig,
    })
    expect(getRedirectUrl(response)).toBeNull()
  })
})

describe("printed sample QR codes", () => {
  it.each([
    ["01-mist-matcha", "mist-matcha-1kg"],
    ["02-dew-matcha", "dew-matcha-1kg"],
    ["03-grove-matcha", "grove-matcha-1kg"],
    ["04-ridge-matcha", "ridge-matcha-1kg"],
    ["05-summit-matcha", "summit-matcha-1kg"],
    ["06-ember-hojicha", "ember-hojicha-1kg"],
  ])("temporarily sends /products/%s to wholesale %s", async (printed, handle) => {
    const response = await unstable_getResponseFromNextConfig({
      url: `${origin}/products/${printed}?utm_source=qr`,
      nextConfig,
    })
    expect(response.status).toBe(307)
    expect(getRedirectUrl(response)).toBe(`${wholesale}/products/${handle}?utm_source=qr`)
  })
})
