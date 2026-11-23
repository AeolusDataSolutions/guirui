import { describe, expect, it } from "vitest"

import { isPrepMethodId } from "@lib/preparation"
import { PREP_TOOLS } from "@lib/preparation/tools"
import { megaMenuItems } from "./mega-menu-data"

const hrefs = megaMenuItems.flatMap((item) => [
  item.href,
  item.featuredCard.href,
  ...item.sections.flatMap((s) => s.subColumns.flat().map((l) => l.href)),
])

describe("mega menu brew links", () => {
  const brewLinks = hrefs.filter((h) => h.startsWith("/brew/"))

  it("has per-method and tools links", () => {
    expect(brewLinks).toEqual(
      expect.arrayContaining([
        "/brew/usucha",
        "/brew/koicha",
        "/brew/matcha-latte",
        "/brew/hojicha-latte",
        "/brew/tools#care",
      ])
    )
  })

  it("points every /brew/<x> link at a real method or the tools page", () => {
    for (const href of brewLinks) {
      const [path, hash] = href.slice("/brew/".length).split("#")
      if (path === "tools") {
        if (hash && hash !== "care") {
          expect(PREP_TOOLS.map((t) => t.id)).toContain(hash)
        }
      } else {
        expect(isPrepMethodId(path), href).toBe(true)
      }
    }
  })
})
