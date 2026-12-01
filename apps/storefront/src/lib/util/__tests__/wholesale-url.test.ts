import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { megaMenuItems } from "../../mega-menu-data.ts"
import { primaryNav } from "../../navigation.ts"
import { isExternalHref, wholesaleUrl } from "../../wholesale-url.ts"

function withWholesaleEnv(value: string | undefined, fn: () => void) {
  const original = process.env.NEXT_PUBLIC_WHOLESALE_URL
  if (value === undefined) {
    delete process.env.NEXT_PUBLIC_WHOLESALE_URL
  } else {
    process.env.NEXT_PUBLIC_WHOLESALE_URL = value
  }
  try {
    fn()
  } finally {
    if (original === undefined) {
      delete process.env.NEXT_PUBLIC_WHOLESALE_URL
    } else {
      process.env.NEXT_PUBLIC_WHOLESALE_URL = original
    }
  }
}

describe("wholesaleUrl", () => {
  it("builds an absolute url on the production wholesale host by default", () => {
    withWholesaleEnv(undefined, () => {
      assert.equal(
        wholesaleUrl("/apply"),
        "https://wholesale.guiruimatcha.com/apply"
      )
      assert.equal(wholesaleUrl("/"), "https://wholesale.guiruimatcha.com/")
    })
  })

  it("falls back to the production wholesale host when NEXT_PUBLIC_WHOLESALE_URL is blank", () => {
    withWholesaleEnv("   ", () => {
      assert.equal(
        wholesaleUrl("/store"),
        "https://wholesale.guiruimatcha.com/store"
      )
    })
  })

  it("uses NEXT_PUBLIC_WHOLESALE_URL and avoids double slashes", () => {
    withWholesaleEnv("https://staging-wholesale.guiruimatcha.com/", () => {
      assert.equal(
        wholesaleUrl("/apply", "us"),
        "https://staging-wholesale.guiruimatcha.com/us/apply"
      )
      assert.equal(
        wholesaleUrl("//apply", "/us/"),
        "https://staging-wholesale.guiruimatcha.com/us/apply"
      )
    })
  })
})

describe("isExternalHref", () => {
  it("flags only absolute urls as external", () => {
    assert.equal(isExternalHref("https://x.co"), true)
    assert.equal(isExternalHref("http://localhost:8001/apply"), true)
    assert.equal(isExternalHref("/cafes"), false)
    assert.equal(isExternalHref("#inquiry"), false)
  })
})

describe("megaMenuItems wholesale links", () => {
  it("points the three wholesale mega-menu links at the wholesale site", () => {
    const links = megaMenuItems
      .find((i) => i.id === "cafes")!
      .sections.flatMap((s) => s.subColumns.flat())

    for (const label of [
      "Wholesale teas (1 kg)",
      "Wholesale site",
      "Open Wholesale Account",
    ]) {
      assert.match(
        links.find((l) => l.label === label)!.href,
        /^https:\/\/.*wholesale/
      )
    }

    for (const label of ["Request samples", "Request a cupping call", "Contact the team"]) {
      assert.equal(links.find((l) => l.label === label)!.href, "/cafes/samples")
    }
  })
})

describe("primary navigation", () => {
  it("sends Cafés to the wholesale landing page", () => {
    const { href } = primaryNav.find(({ label }) => label === "Cafés")!
    assert.equal(href, "https://wholesale.guiruimatcha.com/")
  })
})
