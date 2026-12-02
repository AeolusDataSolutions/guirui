import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { it } from "node:test"

import { pricedFetchOptions } from "../fetch-options.ts"

it("serves price-bearing data uncached", () => {
  assert.deepEqual(pricedFetchOptions, { cache: "no-store" })
})

it("no price-bearing data module uses the cache tags", () => {
  for (const file of [
    "products.ts",
    "variants.ts",
    "cart.ts",
    "categories.ts",
    "collections.ts",
    "standing-orders.ts",
  ]) {
    const source = readFileSync(new URL(`../${file}`, import.meta.url), "utf8")
    assert.doesNotMatch(source, /getCacheOptions|next:\s*{/, file)
  }
})
