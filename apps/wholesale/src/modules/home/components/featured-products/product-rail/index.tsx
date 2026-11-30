import { getTranslations } from "next-intl/server"
import { getProductsById } from "@/lib/data/products"
import { HttpTypes } from "@medusajs/types"

import InteractiveLink from "@/modules/common/components/interactive-link"
import ProductPreview from "@/modules/products/components/product-preview"

export default async function ProductRail({
  collection,
  region,
}: {
  collection: HttpTypes.StoreCollection
  region: HttpTypes.StoreRegion
}) {
  const { products } = collection

  if (!products?.length) {
    return null
  }

  const productsWithPrices = await getProductsById({
    ids: products.map((p) => p.id!),
    regionId: region.id,
  })

  const t = await getTranslations("Home")
  if (!productsWithPrices.length) return null

  return (
    <div className="content-container py-12 small:py-24 bg-paper">
      <div className="flex justify-between mb-8">
        <h2 className="editorial-heading">{collection.title}</h2>
        <InteractiveLink href={`/collections/${collection.handle}`}>
          {t("viewCollection")}
        </InteractiveLink>
      </div>
      <ul className="grid grid-cols-2 gap-4 small:grid-cols-3 small:gap-6 medium:grid-cols-4">
        {productsWithPrices &&
          productsWithPrices.map((product) => (
            <li key={product.id}>
              <ProductPreview product={product} region={region} />
            </li>
          ))}
      </ul>
    </div>
  )
}
