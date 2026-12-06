import assert from "node:assert/strict"
import { describe, it } from "node:test"
import cloudflareImageLoader from "../../cloudflare-image-loader.ts"

function withEnv(vars: Record<string, string | undefined>, fn: () => void) {
  const prev: Record<string, string | undefined> = {}
  for (const [key, value] of Object.entries(vars)) {
    prev[key] = process.env[key]
    if (value === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = value
    }
  }
  try {
    fn()
  } finally {
    for (const [key, value] of Object.entries(prev)) {
      if (value === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = value
      }
    }
  }
}

function withBaseUrl(url: string | undefined, fn: () => void) {
  withEnv({ NEXT_PUBLIC_BASE_URL: url, NEXT_PUBLIC_DEPLOY_ENV: undefined }, fn)
}

describe("cloudflareImageLoader", () => {
  it("passes through directly on localhost or missing base URL", () => {
    withBaseUrl("http://localhost:8000", () => {
      assert.equal(
        cloudflareImageLoader({ src: "/images/guirui/tea-garden-aerial.webp", width: 1200 }),
        "/images/guirui/tea-garden-aerial.webp"
      )
    })
  })

  it("rewrites relative raster images to /cdn-cgi/image on https origins", () => {
    withBaseUrl("https://guiruimatcha.com", () => {
      assert.equal(
        cloudflareImageLoader({
          src: "/images/guirui/tea-garden-aerial.webp",
          width: 800,
          quality: 80,
        }),
        "/cdn-cgi/image/width=800,quality=80,format=auto/images/guirui/tea-garden-aerial.webp"
      )
    })
  })

  it("rewrites same-zone media URLs and skips SVGs and third-party URLs", () => {
    withBaseUrl("https://guiruimatcha.com", () => {
      assert.equal(
        cloudflareImageLoader({
          src: "https://media.guiruimatcha.com/tin.webp",
          width: 640,
        }),
        "/cdn-cgi/image/width=640,quality=75,format=auto/https://media.guiruimatcha.com/tin.webp"
      )
      assert.equal(
        cloudflareImageLoader({ src: "/images/brand/guirui-wordmark.svg", width: 488 }),
        "/images/brand/guirui-wordmark.svg"
      )
      assert.equal(
        cloudflareImageLoader({ src: "https://example-bucket.s3.amazonaws.com/a.jpg", width: 400 }),
        "https://example-bucket.s3.amazonaws.com/a.jpg"
      )
    })
  })

  it("passes through directly on staging hosts, which sit behind Cloudflare Access", () => {
    withBaseUrl("https://staging.guiruimatcha.com", () => {
      assert.equal(
        cloudflareImageLoader({
          src: "/images/products/guirui-tin-cutout.webp?finish=matte-white-studio-v2",
          width: 640,
        }),
        "/images/products/guirui-tin-cutout.webp?finish=matte-white-studio-v2"
      )
      assert.equal(
        cloudflareImageLoader({
          src: "https://media.guiruimatcha.com/tin.webp",
          width: 640,
        }),
        "https://media.guiruimatcha.com/tin.webp"
      )
    })
  })

  it("passes through directly when the deploy env is staging", () => {
    withEnv(
      {
        NEXT_PUBLIC_BASE_URL: "https://preview.guiruimatcha.com",
        NEXT_PUBLIC_DEPLOY_ENV: "staging",
      },
      () => {
        assert.equal(
          cloudflareImageLoader({ src: "/images/guirui/tea-garden.webp", width: 800 }),
          "/images/guirui/tea-garden.webp"
        )
      }
    )
  })

  it("still rewrites on production when the deploy env is production", () => {
    withEnv(
      {
        NEXT_PUBLIC_BASE_URL: "https://guiruimatcha.com",
        NEXT_PUBLIC_DEPLOY_ENV: "production",
      },
      () => {
        assert.equal(
          cloudflareImageLoader({ src: "/images/guirui/tea-garden.webp", width: 800 }),
          "/cdn-cgi/image/width=800,quality=75,format=auto/images/guirui/tea-garden.webp"
        )
      }
    )
  })
})
