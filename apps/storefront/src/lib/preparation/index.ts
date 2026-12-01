import { metadataList, productsInOrder, teaHandles } from "@lib/retail-catalog"
import type { HttpTypes } from "@medusajs/types"

import { selectMethods, type PrepMethod } from "./methods"

export * from "./methods"

/** Preparation methods that suit a product, driven by its catalog metadata. */
export function methodsForProduct(product: Pick<HttpTypes.StoreProduct, "metadata">) {
  const { kind, use } = product.metadata ?? {}
  return selectMethods({
    kind: typeof kind === "string" ? kind : undefined,
    use: metadataList(use),
  })
}

export function productsForMethod<T extends Pick<HttpTypes.StoreProduct, "handle" | "metadata">>(
  products: T[],
  method: PrepMethod
) {
  return productsInOrder(products, teaHandles).filter(
    ({ metadata }) => metadata?.kind === method.kind
  )
}
