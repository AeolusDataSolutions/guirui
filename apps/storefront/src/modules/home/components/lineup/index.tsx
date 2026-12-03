import { productsInOrder } from "@lib/retail-catalog"
import { HttpTypes } from "@medusajs/types"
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
    </section>
  )
}
