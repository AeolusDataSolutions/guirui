import { getProductPrice } from "@lib/util/get-product-price"
import { getGradeMeta } from "@lib/util/grade"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { DisplayHeading, Eyebrow } from "@modules/common/components/label"
import Thumbnail from "@modules/products/components/thumbnail"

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
    <section className="border-t-rule border-ink" data-testid="complete-the-ritual">
      <div className="content-container py-10 flex flex-col gap-2">
        <Eyebrow>Complete the ritual</Eyebrow>
        <DisplayHeading className="text-4xl">Goes well with</DisplayHeading>
      </div>
      <ul className="grid grid-cols-1 xsmall:grid-cols-3 gap-[1.5px] bg-ink border-t-rule border-ink">
        {picks.map((p) => {
          const { cheapestPrice } = getProductPrice({ product: p })
          return (
            <li key={p.id} className="bg-paper">
              <LocalizedClientLink
                href={`/products/${p.handle}`}
                className="group grid grid-cols-[96px_1fr] gap-4 p-5 items-center"
              >
                <Thumbnail thumbnail={p.thumbnail} images={p.images} size="square" />
                <div className="flex flex-col gap-1">
                  <span className="display text-2xl">{p.title}</span>
                  <span className="text-xs text-ink-muted">{p.subtitle}</span>
                  {cheapestPrice && (
                    <span className="font-mono text-xs mt-1">
                      {(p.variants?.length ?? 0) > 1 ? "From " : ""}
                      {cheapestPrice.calculated_price}
                    </span>
                  )}
                </div>
              </LocalizedClientLink>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
