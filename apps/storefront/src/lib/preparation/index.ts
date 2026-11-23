import { getGradeMeta } from "@lib/util/grade"
import { HttpTypes } from "@medusajs/types"

import { selectMethods, type MethodSelection, type PrepMethod } from "./methods"

export * from "./methods"

/** Preparation methods that suit a product, driven by its catalog metadata. */
export function methodsForProduct(
  product: Pick<HttpTypes.StoreProduct, "metadata"> | null | undefined
): MethodSelection[] {
  const meta = getGradeMeta(product)

  if (meta) {
    return selectMethods({ kind: meta.kind, use: meta.use })
  }

  return selectMethods({
    kind: String(product?.metadata?.kind ?? "") || undefined,
  })
}

/** Products whose grade suits a method, ordered by grade level ascending. */
export function productsForMethod<T extends Pick<HttpTypes.StoreProduct, "metadata">>(
  products: T[],
  method: PrepMethod
): T[] {
  return products
    .flatMap((product) => {
      const level = getGradeMeta(product)?.level
      return level !== undefined && method.gradeLevels.includes(level)
        ? [{ product, level }]
        : []
    })
    .sort((a, b) => a.level - b.level)
    .map(({ product }) => product)
}
