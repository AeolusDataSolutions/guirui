import assert from "node:assert/strict"
import { test } from "node:test"
import { isProductInStock, isVariantInStock } from "../inventory.ts"

test("a managed variant is in stock only with inventory or backorders", () => {
  const base = { manage_inventory: true, allow_backorder: false }

  assert.equal(isVariantInStock({ ...base, inventory_quantity: 3 }), true)
  assert.equal(isVariantInStock({ ...base, inventory_quantity: 0 }), false)
  assert.equal(isVariantInStock(base), false)
  assert.equal(
    isVariantInStock({ ...base, allow_backorder: true, inventory_quantity: 0 }),
    true
  )
  assert.equal(isVariantInStock({ manage_inventory: false }), true)
  assert.equal(isVariantInStock(undefined), false)
})

test("a product is in stock when any variant is", () => {
  const out = { manage_inventory: true, inventory_quantity: 0 }
  const available = { manage_inventory: true, inventory_quantity: 1 }

  assert.equal(isProductInStock({ variants: [out, available] }), true)
  assert.equal(isProductInStock({ variants: [out] }), false)
  assert.equal(isProductInStock({ variants: null }), false)
})
