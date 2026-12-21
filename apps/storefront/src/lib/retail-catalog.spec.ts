import { describe, expect, it } from "vitest"

import { productCardFields } from "./retail-catalog"

describe("productCardFields", () => {
  it("requests whole variants so their metadata survives a region_id query", () => {
    const fields = productCardFields.split(",")
    expect(fields).toContain("*variants")
    expect(fields).toContain("*variants.calculated_price")
    expect(fields.some((field) => /^variants\./.test(field))).toBe(false)
  })
})
