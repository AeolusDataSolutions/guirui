import Image from "next/image"

import { productsInOrder, refillForTea } from "@lib/retail-catalog"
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

  const refillTeas = lineup.filter(
    (product) =>
      Boolean(refillForTea[product.handle]) &&
      product.variants?.some(({ metadata }) => metadata?.format === "refill")
  )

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

      {refillTeas.length > 0 && (
        <div
          className="mt-10 flex flex-col gap-6 border-t border-mist pt-8 small:mt-14 small:flex-row small:items-center small:gap-10 small:pt-10"
          data-testid="lineup-refills"
        >
          <div className="relative aspect-square w-36 shrink-0 bg-paper-deep small:w-44">
            <Image
              src="/images/products/guirui-tin-and-refill-cutout.webp?finish=matte-white-studio-v2"
              alt="Guirui refillable tin and sealed 30 g refill cartridge"
              fill
              sizes="176px"
              className="object-contain p-[10%]"
            />
          </div>
          <div className="flex max-w-xl flex-col gap-2.5">
            <h3 className="editorial-heading text-storefront-mobile-heading">
              Keep the tin, refill the tea
            </h3>
            <p className="text-storefront-body text-ink-soft">
              Every tin is made to stay on your counter. When it runs low, drop
              in a foil-sealed 30 g refill cartridge — fresher tea, less waste,
              and less than a new tin.
            </p>
            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-1">
              {refillTeas.map((tea) => (
                <LocalizedClientLink
                  key={tea.id}
                  href={`/products/${refillForTea[tea.handle]}`}
                  className="text-storefront-small underline underline-offset-4 hover:text-matcha"
                >
                  Shop {tea.title} refill
                </LocalizedClientLink>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
