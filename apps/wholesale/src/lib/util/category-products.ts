type ProductCategories = {
  id: string
  categories?: readonly { id: string }[] | null
}

/**
 * Gives each category its products. They come from the product list, which is
 * scoped to this sales channel; categories are shared with the retail shop.
 */
export function assignProducts<
  P extends ProductCategories,
  T extends { id: string },
>(categories: readonly T[], products: readonly P[]) {
  return categories.map((category) => ({
    ...category,
    products: products.filter((product) =>
      product.categories?.some(({ id }) => id === category.id)
    ),
  }))
}
