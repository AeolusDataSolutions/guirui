import { productsInOrder } from "@lib/retail-catalog"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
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
      className="content-container py-12 small:py-14"
      data-testid="retail-lineup"
    >
      <div className="mb-8 flex flex-col justify-between gap-4 small:mb-10 small:flex-row small:items-end">
        <div className="flex max-w-lg flex-col gap-3">
          <h2 id="lineup-heading" className="editorial-heading text-3xl small:text-5xl">
            Tea and teaware
          </h2>
          <p className="text-sm leading-relaxed text-ink-soft small:text-base">
            Ceremonial matcha and roasted hojicha in 30g refillable tins and 12-stick packs.
          </p>
        </div>
        <LocalizedClientLink
          href="/store"
          className="inline-flex min-h-11 items-center gap-2 self-start text-sm text-matcha underline underline-offset-4 hover:text-matcha-dark small:self-end"
          data-testid="lineup-shop-link"
        >
          Shop all <span aria-hidden="true">→</span>
        </LocalizedClientLink>
      </div>

      <ol className="grid grid-cols-2 gap-x-4 gap-y-10 small:grid-cols-3 small:gap-x-8 small:gap-y-14">
        {lineup.map((product) => (
          <li key={product.id} data-testid={`lineup-${product.handle}`}>
            <ProductPreview product={product} region={region} />
          </li>
        ))}
      </ol>
    </section>
  )
}
