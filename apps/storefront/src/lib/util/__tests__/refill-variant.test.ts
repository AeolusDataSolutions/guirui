import assert from "node:assert/strict"
import { test } from "node:test"
import type { HttpTypes } from "@medusajs/types"
import { refillVariant, teaForRefill } from "../../retail-catalog.ts"

const parentTea = {
  id: "prod_matcha",
  handle: "ceremonial-matcha",
  title: "Ceremonial Matcha",
  metadata: { kind: "matcha" },
  variants: [{ id: "variant_tin", metadata: { format: "tin" } }],
} as unknown as HttpTypes.StoreProduct

test("refill handles resolve to the parent tea", () => {
  assert.equal(teaForRefill("ceremonial-matcha-refill"), "ceremonial-matcha")
  assert.equal(teaForRefill("roasted-hojicha-refill"), "roasted-hojicha")
  assert.equal(teaForRefill("ceremonial-matcha"), undefined)
  assert.equal(teaForRefill("ritual-preparation-set"), undefined)
})

test("the refill is a variant of the parent tea, not a separate product", () => {
  assert.equal(refillVariant(parentTea), undefined)

  const cartridge = {
    id: "variant_refill",
    sku: "GR-CM-R30",
    metadata: { format: "refill" },
  }
  const tea = {
    ...parentTea,
    variants: [
      ...parentTea.variants!,
      cartridge as unknown as HttpTypes.StoreProductVariant,
    ],
  } as unknown as HttpTypes.StoreProduct

  assert.equal(refillVariant(tea)?.id, "variant_refill")
  assert.equal(tea.variants?.length, 2)
})
