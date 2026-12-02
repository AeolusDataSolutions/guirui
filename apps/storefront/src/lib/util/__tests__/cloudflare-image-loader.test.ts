import assert from "node:assert/strict"
import { describe, it } from "node:test"
import cloudflareImageLoader from "../../cloudflare-image-loader.ts"

function withBaseUrl(url: string | undefined, fn: () => void) {
  const prev = process.env.NEXT_PUBLIC_BASE_URL
  if (url === undefined) {
    delete process.env.NEXT_PUBLIC_BASE_URL
  } else {
    process.env.NEXT_PUBLIC_BASE_URL = url
  }
  try {
    fn()
  } finally {
    if (prev === undefined) {
      delete process.env.NEXT_PUBLIC_BASE_URL
    } else {
      process.env.NEXT_PUBLIC_BASE_URL = prev
    }
  }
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
    withBaseUrl("https://staging.guiruimatcha.com", () => {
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
})
