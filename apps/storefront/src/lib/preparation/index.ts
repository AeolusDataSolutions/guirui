import { getGradeMeta } from "@lib/util/grade"
import { HttpTypes } from "@medusajs/types"

import { selectMethods, type MethodSelection } from "./methods"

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
