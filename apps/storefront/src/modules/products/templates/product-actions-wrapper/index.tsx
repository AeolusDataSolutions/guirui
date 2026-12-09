import { listProducts } from "@lib/data/products"
import { refillProduct } from "@lib/retail-catalog"
import type { SubscriptionOffer } from "@lib/util/subscription-types"
import { HttpTypes } from "@medusajs/types"
import ProductActions from "@modules/products/components/product-actions"

/**
 * Fetches real time pricing for a product and renders the product actions component.
 */
export default async function ProductActionsWrapper({
  id,
  refillOnly = false,
  region,
  offer = null,
  offers,
}: {
  id: string
  refillOnly?: boolean
  region: HttpTypes.StoreRegion
  offer?: SubscriptionOffer | null
  offers?: SubscriptionOffer[]
}) {
  const catalogProduct = await listProducts({
    queryParams: { id: [id] },
    regionId: region.id,
  }).then(({ response }) => response.products[0])

  const product = refillOnly ? refillProduct(catalogProduct) : catalogProduct
  if (!product) {
    return null
  }

  return (
    <ProductActions
      product={product}
      region={region}
      offer={offer}
      offers={offers}
    />
  )
}
