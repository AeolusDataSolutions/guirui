import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { statSync } from "node:fs"
import { gridCutout, isCutoutImage, resolveProductImage } from "../packshot.ts"

const FILE = "/images/products/mist-matcha-1kg-cutout.webp"

describe("resolveProductImage", () => {
  it("strips the origin for known hosts", () => {
    for (const host of [
      "guiruimatcha.com",
      "www.guiruimatcha.com",
      "store.guiruimatcha.com",
      "staging.guiruimatcha.com",
      "wholesale.guiruimatcha.com",
      "staging-wholesale.guiruimatcha.com",
    ]) {
      assert.equal(resolveProductImage(`https://${host}${FILE}`), FILE)
    }
    assert.equal(resolveProductImage(`http://localhost:8000${FILE}`), FILE)
    assert.equal(resolveProductImage(`http://localhost:8001${FILE}`), FILE)
  })

  it("serves the sample pouches from this site too", () => {
    for (const name of ["mist-matcha-20g", "sample-box-20g"]) {
      const path = `/images/products/${name}-cutout.webp`
      assert.equal(resolveProductImage(`https://guiruimatcha.com${path}`), path)
    }
  })

  it("leaves other URLs unchanged", () => {
    for (const url of [
      `http://guiruimatcha.com${FILE}`,
      `https://localhost:8000${FILE}`,
      `http://localhost:9000${FILE}`,
      `https://evil.com${FILE}`,
      `https://guiruimatcha.com.evil.com${FILE}`,
      `https://guiruimatcha.com/images/products/mist-matcha-30g.webp`,
      `https://guiruimatcha.com/images/products/mist-matcha-30g-cutout.webp`,
      `https://guiruimatcha.com/other/mist-matcha-1kg-cutout.webp`,
      `https://guiruimatcha.com/images/products/../x-1kg-cutout.webp`,
      FILE,
      "not a url",
    ]) {
      assert.equal(resolveProductImage(url), url)
    }
  })

  it("passes through missing values", () => {
    assert.equal(resolveProductImage(undefined), undefined)
    assert.equal(resolveProductImage(null), undefined)
    assert.equal(resolveProductImage(""), undefined)
  })
})

describe("isCutoutImage", () => {
  it("detects cut-outs", () => {
    assert.equal(isCutoutImage(FILE), true)
    assert.equal(isCutoutImage(`${FILE}?v=2`), true)
    assert.equal(isCutoutImage("/images/products/x.webp"), false)
    assert.equal(isCutoutImage(null), false)
  })
})

it("keeps the seven responsive grid images within the mobile transfer budget", () => {
  let bytes = 0
  for (const name of [
    "mist-matcha-1kg", "dew-matcha-1kg", "grove-matcha-1kg",
    "ridge-matcha-1kg", "summit-matcha-1kg", "ember-hojicha-1kg", "sample-box-20g",
  ]) {
    const path = gridCutout(`/images/products/${name}-cutout.webp`)
    assert.ok(path)
    bytes += statSync(new URL(`../../../../public${path}`, import.meta.url)).size
  }
  assert.ok(bytes < 325000)
  assert.equal(gridCutout(FILE + "?v=2"), "/images/products/grid/mist-matcha-1kg-cutout.webp?v=2")
  assert.equal(gridCutout("https://example.org" + FILE), undefined)
  assert.equal(gridCutout("/images/products/mist-matcha-20g-cutout.webp"), undefined)
})
