import assert from "node:assert/strict"
import { test } from "node:test"
import { isFreeCart, isSampleProduct, maxQuantity } from "../samples.ts"

test("recognises a sample by its kind", () => {
  assert.ok(isSampleProduct({ metadata: { kind: "sample" } }))
  assert.ok(!isSampleProduct({ metadata: { kind: "matcha" } }))
  assert.ok(!isSampleProduct({ metadata: null }))
})

test("limits free items to one, and others to the stock", () => {
  assert.equal(maxQuantity(0, 100), 1)
  assert.equal(maxQuantity(0, 0), 0)
  assert.equal(maxQuantity(115, 100), 100)
})

test("skips payment only for a filled cart with a known total of zero", () => {
  assert.ok(isFreeCart({ total: 0, items: [{}] }))
  assert.ok(!isFreeCart({ total: 0, items: [] }))
  assert.ok(!isFreeCart({ total: 115, items: [{}] }))
  assert.ok(!isFreeCart({ total: null, items: [{}] }))
  assert.ok(!isFreeCart({ items: [{}] }))
})
