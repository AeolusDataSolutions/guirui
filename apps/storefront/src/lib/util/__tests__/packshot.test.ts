import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { getHoverImage, getPackshotBackground, isCutoutImage } from "../packshot.ts"

describe("isCutoutImage", () => {
  it("accepts cut-out webp paths and URLs", () => {
    assert.equal(isCutoutImage("/images/products/guirui-tin-cutout.webp"), true)
    assert.equal(
      isCutoutImage("https://guiruimatcha.com/images/products/guirui-tin-and-refill-cutout.webp?v=2"),
      true
    )
  })

  it("rejects other images and empty values", () => {
    assert.equal(isCutoutImage("/images/products/tin.webp"), false)
    assert.equal(isCutoutImage("/images/products/tin-cutout.png"), false)
    assert.equal(isCutoutImage(""), false)
    assert.equal(isCutoutImage(null), false)
    assert.equal(isCutoutImage(undefined), false)
  })
})

describe("getPackshotBackground", () => {
  const withBg = (value: unknown) => ({ metadata: { packshot_background: value } })

  it("returns storefront image paths", () => {
    assert.equal(
      getPackshotBackground(withBg("/images/guirui/tea-garden-shaded-rows.webp")),
      "/images/guirui/tea-garden-shaded-rows.webp"
    )
  })

  it("rejects anything that is not a plain /images/ path", () => {
    for (const bad of [
      "https://evil.example/images/x.webp",
      "//evil.example/images/x.webp",
      "/other/x.webp",
      "/images/../secret.webp",
      "images/x.webp",
      "",
      42,
      null,
    ]) {
      assert.equal(getPackshotBackground(withBg(bad)), null)
    }
  })

  it("returns null when metadata is missing", () => {
    assert.equal(getPackshotBackground({ metadata: null }), null)
    assert.equal(getPackshotBackground({}), null)
    assert.equal(getPackshotBackground(null), null)
  })
})

describe("getHoverImage", () => {
  it("returns storefront image paths and rejects anything else", () => {
    const path = "/images/guirui/matcha-powder-spoon.webp"
    assert.equal(getHoverImage({ metadata: { hover_image: path } }), path)
    assert.equal(getHoverImage({ metadata: { packshot_background: path } }), null)
    for (const bad of ["https://evil.example/images/x.webp", "/images/../x.webp", "/images\\x.webp", "", 42]) {
      assert.equal(getHoverImage({ metadata: { hover_image: bad } }), null)
    }
    assert.equal(getHoverImage(null), null)
  })
})
