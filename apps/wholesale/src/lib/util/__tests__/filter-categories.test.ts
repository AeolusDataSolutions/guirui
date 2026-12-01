import assert from "node:assert/strict"
import test from "node:test"
import { filterCategoriesWithProducts } from "../filter-categories.ts"

test("keeps categories with wholesale products and all their ancestors", () => {
  const categories = [
    { id: "tea", parent_category_id: null, products: [] },
    { id: "sets", parent_category_id: null, products: [] },
    { id: "matcha", parent_category_id: "tea", products: [] },
    { id: "empty-branch", parent_category_id: "matcha", products: [] },
    { id: "bulk", parent_category_id: "matcha", products: [{ id: "product-1" }] },
    { id: "hojicha", parent_category_id: null, products: [{ id: "product-2" }] },
  ]

  assert.deepEqual(
    filterCategoriesWithProducts(categories).map(({ id }) => id),
    ["tea", "matcha", "bulk", "hojicha"]
  )
})

test("hides an entirely empty branch, including categories with missing products", () => {
  assert.deepEqual(
    filterCategoriesWithProducts([
      { id: "teaware", products: null },
      { id: "whisks", parent_category_id: "teaware" },
    ]),
    []
  )
})
