type Category = {
  id: string
  parent_category_id?: string | null
  products?: readonly unknown[] | null
}

export function filterCategoriesWithProducts<T extends Category>(
  categories: readonly T[]
): T[] {
  const byId = new Map(categories.map((category) => [category.id, category]))
  const visibleIds = new Set<string>()

  for (const category of categories) {
    if (!category.products?.length) continue

    let current: T | undefined = category
    while (current && !visibleIds.has(current.id)) {
      visibleIds.add(current.id)
      current = current.parent_category_id
        ? byId.get(current.parent_category_id)
        : undefined
    }
  }

  return categories.filter((category) => visibleIds.has(category.id))
}
