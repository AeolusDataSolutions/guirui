import "server-only"

import { getProductsById } from "./products"

export async function listPricedVariants(
  productIds: string[],
  regionId: string
) {
  const ids = [...new Set(productIds)]
  const products = ids.length ? await getProductsById({ ids, regionId }) : []

  return products.flatMap((product) => product.variants ?? [])
}
