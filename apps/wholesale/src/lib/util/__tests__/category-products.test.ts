import assert from "node:assert/strict"
import { test } from "node:test"
import { assignProducts } from "../category-products.ts"
import { filterCategoriesWithProducts } from "../filter-categories.ts"

const categories = [{ id: "matcha" }, { id: "teaware" }]
const products = [
  { id: "bag", categories: [{ id: "matcha" }] },
  { id: "uncategorised", categories: null },
]

test("gives each category the products listed in it", () => {
  assert.deepEqual(
    assignProducts(categories, products).map(({ id, products }) => [
      id,
      products.map((product) => product.id),
    ]),
    [
      ["matcha", ["bag"]],
      ["teaware", []],
    ]
  )
})

test("categories left without products are hidden", () => {
  const visible = filterCategoriesWithProducts(
    assignProducts(categories, products)
  )

  assert.deepEqual(visible.map(({ id }) => id), ["matcha"])
})

test("does not change the categories passed in", () => {
  assignProducts(categories, products)

  assert.deepEqual(categories, [{ id: "matcha" }, { id: "teaware" }])
})
