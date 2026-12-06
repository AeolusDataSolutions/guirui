import assert from "node:assert/strict"
import { test } from "node:test"
import type { HttpTypes } from "@medusajs/types"
import { initialVariant, refillCartridgeImage, refillProduct, teaForRefill } from "../../retail-catalog.ts"

const parentTea = {
  id: "prod_matcha",
  handle: "ceremonial-matcha",
  title: "Ceremonial Matcha",
  metadata: { kind: "matcha", packshot_background: "/images/flower.webp" },
  variants: [{ id: "variant_tin", metadata: { format: "tin" } }],
} as unknown as HttpTypes.StoreProduct

test("does not expose a refill page until the existing tea has a refill variant", () => {
  assert.equal(teaForRefill("ceremonial-matcha-refill"), parentTea.handle)
  assert.equal(refillProduct(parentTea), undefined)
})

test("the refill page reuses the catalog variant and omits outer-tin imagery", () => {
  const cartridge = {
    id: "variant_refill",
    sku: "GR-CM-R30",
    inventory_quantity: 12,
    calculated_price: { calculated_amount: 26, currency_code: "usd" },
    metadata: { format: "refill" },
  }
  const tea = { ...parentTea, variants: [...parentTea.variants!, cartridge as unknown as HttpTypes.StoreProductVariant] }
  const page = refillProduct(tea)
  assert.ok(page)
  assert.equal(initialVariant(page, "variant_tin")?.id, cartridge.id)
  assert.equal(page.handle, "ceremonial-matcha-refill")
  assert.equal(page.id, tea.id)
  assert.deepEqual(page.variants?.map(({ id, sku, inventory_quantity, calculated_price }) =>
    ({ id, sku, inventory_quantity, calculated_price })), [{
    id: cartridge.id,
    sku: cartridge.sku,
    inventory_quantity: cartridge.inventory_quantity,
    calculated_price: cartridge.calculated_price,
  }])
  assert.equal(page.thumbnail, refillCartridgeImage)
  assert.equal(page.metadata?.packshot_background, null)
  assert.equal(tea.variants?.length, 2)
})
