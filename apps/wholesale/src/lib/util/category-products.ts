type Category<P extends { id: string }> = {
  products?: readonly P[] | null
}

/**
 * Categories are shared with the retail shop and the API returns their products
 * from every sales channel, so drop the ones this channel doesn't list.
 */
export function keepListedProducts<
  P extends { id: string },
  T extends Category<P>,
>(categories: readonly T[], listedProductIds: readonly string[]) {
  const listed = new Set(listedProductIds)

  return categories.map((category) => ({
    ...category,
    products: (category.products ?? []).filter(({ id }) => listed.has(id)),
  }))
}
