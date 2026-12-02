import assert from "node:assert/strict"
import { test } from "node:test"
import { getCartItemCount } from "../get-cart-item-count.ts"

test("counts cart quantity across line items", () => {
  assert.equal(getCartItemCount([{ quantity: 2 }, { quantity: 3 }]), 5)
})

test("returns zero when the cart has no line items", () => {
  assert.equal(getCartItemCount([]), 0)
  assert.equal(getCartItemCount(null), 0)
  assert.equal(getCartItemCount(), 0)
})
