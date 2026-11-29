import { getProductPrice } from "@lib/util/get-product-price"
import { getGradeMeta } from "@lib/util/grade"
import { HttpTypes } from "@medusajs/types"
import { Eyebrow } from "@modules/common/components/label"
import EditorialProductCard from "@modules/products/components/editorial-product-card"

/** Cross-sells chosen per product type rather than by collection. */
function picksFor(product: HttpTypes.StoreProduct): string[] {
  const meta = getGradeMeta(product)
  const kind = (product.metadata as Record<string, unknown> | null)?.kind

  if (meta) {
    return ["tin-and-refill", "whisk-and-bowl-set", "fanjingshan-flight"]
  }
  if (kind === "flight") {
    return ["ritual-starter", "03-grove-matcha", "02-dew-matcha"]
  }
  if (kind === "teaware") {
    return ["ritual-starter", "03-grove-matcha", "fanjingshan-flight"]
  }
  return ["fanjingshan-flight", "whisk-and-bowl-set", "03-grove-matcha"]
}

export default function CompleteTheRitual({
  product,
  catalog,
}: {
  product: HttpTypes.StoreProduct
  catalog: HttpTypes.StoreProduct[]
}) {
  const picks = picksFor(product)
    .filter((handle) => handle !== product.handle)
    .map((handle) => catalog.find((p) => p.handle === handle))
    .filter((p): p is HttpTypes.StoreProduct => !!p)

  if (!picks.length) {
    return null
  }

  return (
    <section
      className="border-t border-mist bg-paper"
      aria-labelledby="complete-the-ritual-heading"
      data-testid="complete-the-ritual"
    >
      <div className="content-container py-12 small:py-16 flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <Eyebrow>Complete the ritual</Eyebrow>
          <h2
            id="complete-the-ritual-heading"
            className="editorial-heading text-3xl small:text-4xl"
          >
            Goes well with
          </h2>
        </div>

        <ul className="grid grid-cols-2 small:grid-cols-3 gap-x-4 gap-y-10 small:gap-x-8">
          {picks.map((p) => {
            const { cheapestPrice } = getProductPrice({ product: p })
            const meta = getGradeMeta(p)
            return (
              <li key={p.id}>
                <EditorialProductCard
                  href={`/products/${p.handle}`}
                  handle={p.handle}
                  title={p.title}
                  subtitle={p.subtitle}
                  thumbnail={p.thumbnail}
                  images={p.images}
                  gradeLevel={meta?.level}
                  gradeName={meta?.name}
                  isHojicha={meta?.kind === "hojicha"}
                  priceNode={
                    cheapestPrice ? (
                      <span>
                        {(p.variants?.length ?? 0) > 1 ? "From " : ""}
                        {cheapestPrice.calculated_price}
                      </span>
                    ) : null
                  }
                  compact
                />
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
