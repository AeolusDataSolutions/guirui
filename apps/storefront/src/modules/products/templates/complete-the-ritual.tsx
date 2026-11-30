import { isTea, productsInOrder, teaHandles, teawareHandles } from "@lib/retail-catalog"
import type { HttpTypes } from "@medusajs/types"
import ProductPreview from "@modules/products/components/product-preview"

export default function CompleteTheRitual({
  product,
  catalog,
  region,
}: {
  product: HttpTypes.StoreProduct
  catalog: HttpTypes.StoreProduct[]
  region: HttpTypes.StoreRegion
}) {
  const handles = isTea(product)
    ? [...teawareHandles, ...teaHandles]
    : [...teaHandles, ...teawareHandles]
  const picks = productsInOrder(
    catalog,
    handles.filter((handle) => handle !== product.handle)
  ).slice(0, 4)

  if (!picks.length) {
    return null
  }

  return (
    <section
      className="border-t border-mist bg-paper"
      aria-labelledby="pairs-heading"
      data-testid="complete-the-ritual"
    >
      <div className="content-container py-12 small:py-16 flex flex-col gap-8">
        <h2 id="pairs-heading" className="editorial-heading text-3xl small:text-4xl">
          Pairs well with
        </h2>

        <ul className="grid grid-cols-2 small:grid-cols-4 gap-x-4 gap-y-10 small:gap-x-8">
          {picks.map((pick) => (
            <li key={pick.id}>
              <ProductPreview product={pick} region={region} compact sizes="(min-width: 1024px) 23vw, 46vw" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
