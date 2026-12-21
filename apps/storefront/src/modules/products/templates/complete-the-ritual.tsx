import { listProducts } from "@lib/data/products"
import { isTea, productCardFields, productsInOrder, teaHandles, teawareHandles } from "@lib/retail-catalog"
import type { HttpTypes } from "@medusajs/types"
import ProductPreview from "@modules/products/components/product-preview"

export default async function CompleteTheRitual({
  product,
  countryCode,
  region,
}: {
  product: HttpTypes.StoreProduct
  countryCode: string
  region: HttpTypes.StoreRegion
}) {
  const handles = isTea(product)
    ? [...teawareHandles, ...teaHandles]
    : [...teaHandles, ...teawareHandles]
  const related = handles.filter((handle) => handle !== product.handle)
  const { response } = await listProducts({
    countryCode,
    queryParams: { handle: related, fields: productCardFields },
  })
  const picks = productsInOrder(response.products, related).slice(0, 4)

  if (!picks.length) {
    return null
  }

  return (
    <section
      className="border-t border-mist bg-paper"
      aria-labelledby="pairs-heading"
      data-testid="complete-the-ritual"
    >
      <div className="content-container flex flex-col gap-8 py-16 small:py-24">
        <h2 id="pairs-heading" className="editorial-heading text-storefront-mobile-heading small:text-storefront-section">
          Pairs well with
        </h2>

        <ul className="grid grid-cols-2 gap-4 small:grid-cols-4 small:gap-6">
          {picks.map((pick) => (
            <li key={pick.id}>
              <ProductPreview product={pick} region={region} sizes="(min-width: 1024px) 23vw, 46vw" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
