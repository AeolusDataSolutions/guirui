import assert from "node:assert/strict"
import { test } from "node:test"
import { breakForQuantity, quantityRange } from "../price-breaks.ts"

const breaks = [
  { min_quantity: 1, max_quantity: 4, amount: 115 },
  { min_quantity: 5, max_quantity: 9, amount: 109 },
  { min_quantity: 10, max_quantity: null, amount: 104 },
]

test("finds the price for a quantity", () => {
  const amounts = [1, 4, 5, 9, 10, 500].map(
    (quantity) => breakForQuantity(breaks, quantity)?.amount
  )
  assert.deepEqual(amounts, [115, 115, 109, 109, 104, 104])
})

test("has no price for nothing or without a ladder", () => {
  assert.equal(breakForQuantity(breaks, 0), undefined)
  assert.equal(breakForQuantity([], 5), undefined)
})

test("describes each step's quantities", () => {
  assert.deepEqual(breaks.map(quantityRange), [
    { kind: "range", from: 1, to: 4 },
    { kind: "range", from: 5, to: 9 },
    { kind: "open", from: 10 },
  ])
  assert.deepEqual(
    quantityRange({ min_quantity: 1, max_quantity: 1, amount: 5 }),
    { kind: "single", from: 1 }
  )
})
