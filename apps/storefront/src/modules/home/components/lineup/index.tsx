import { productsInOrder, refillForTea } from "@lib/retail-catalog"
import { HttpTypes } from "@medusajs/types"
import TinUnfold from "@modules/home/components/tin-unfold"
import ProductPreview from "@modules/products/components/product-preview"

type LineupProps = {
  products: HttpTypes.StoreProduct[]
  region: HttpTypes.StoreRegion
}

export default function Lineup({ products, region }: LineupProps) {
  const lineup = productsInOrder(products)

  if (!lineup.length) {
    return null
  }

  const refillLinks = lineup
    .filter(
      (product) =>
        Boolean(refillForTea[product.handle]) &&
        product.variants?.some(({ metadata }) => metadata?.format === "refill")
    )
    .map((tea) => ({
      handle: tea.handle,
      title: tea.title,
      href: `/products/${refillForTea[tea.handle]}`,
    }))

  return (
    <section
      id="lineup"
      aria-labelledby="lineup-heading"
      className="content-container"
      data-testid="retail-lineup"
    >
      <div className="mb-6 flex items-center justify-between gap-4">
        <h2 id="lineup-heading" className="editorial-heading">
          The tea
        </h2>
      </div>

      <ul
        className={`grid grid-cols-2 gap-x-4 gap-y-8 small:gap-6 ${
          lineup.length === 3 ? "small:grid-cols-3" : "small:grid-cols-4"
        }`}
      >
        {lineup.map((product) => (
          <li key={product.id} data-testid={`lineup-${product.handle}`}>
            <ProductPreview
              product={product}
              region={region}
              sizes="(min-width: 1500px) 332px, (min-width: 1024px) 25vw, 50vw"
            />
          </li>
        ))}
      </ul>

      {refillLinks.length > 0 && (
        <div className="mt-12 border-t border-mist small:mt-16">
          <TinUnfold refillLinks={refillLinks} />
        </div>
      )}
    </section>
  )
}
