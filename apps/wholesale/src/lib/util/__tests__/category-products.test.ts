import assert from "node:assert/strict"
import { test } from "node:test"
import { keepListedProducts } from "../category-products.ts"
import { filterCategoriesWithProducts } from "../filter-categories.ts"

const categories = [
  { id: "matcha", products: [{ id: "bag" }, { id: "retail-tin" }] },
  { id: "teaware", products: [{ id: "whisk" }] },
  { id: "empty", products: null },
]

test("keeps only products listed in the sales channel", () => {
  const result = keepListedProducts(categories, ["bag"])

  assert.deepEqual(
    result.map(({ id, products }) => [id, products.map((p) => p.id)]),
    [
      ["matcha", ["bag"]],
      ["teaware", []],
      ["empty", []],
    ]
  )
})

test("categories left without listed products are hidden", () => {
  const visible = filterCategoriesWithProducts(
    keepListedProducts(categories, ["bag"])
  )

  assert.deepEqual(visible.map(({ id }) => id), ["matcha"])
})

test("does not change the categories passed in", () => {
  keepListedProducts(categories, [])

  assert.equal(categories[0].products?.length, 2)
})
