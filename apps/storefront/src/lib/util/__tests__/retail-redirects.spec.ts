// @vitest-environment node
import { createRequire } from "node:module"
import type { NextConfig } from "next"
import { getRedirectUrl, unstable_getResponseFromNextConfig } from "next/experimental/testing/server"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

const origin = "https://retail.example"
const require = createRequire(import.meta.url)
let nextConfig: NextConfig

beforeAll(() => {
  vi.stubEnv("NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY", "pk_test_redirects")
  vi.stubEnv("NEXT_PUBLIC_BASE_URL", origin)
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
    ["/products/fanjingshan-flight", "/store"],
    ["/find-your-matcha", "/store"],
    ["/collections/the-ladder", "/store"],
    ["/collections/sets", "/store"],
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
    for (const path of ["/us/products/ceremonial-matcha", "/ca/store", "/us/order/order_1/confirmed"]) {
      const response = await unstable_getResponseFromNextConfig({ url: origin + path, nextConfig })
      expect(getRedirectUrl(response)).toBeNull()
    }
  })
})
