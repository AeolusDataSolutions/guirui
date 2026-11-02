import { getProductPrice } from "@lib/util/get-product-price"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { DisplayHeading, Eyebrow } from "@modules/common/components/label"
import Thumbnail from "@modules/products/components/thumbnail"

type Pick = {
  handle: string
  eyebrow: string
  pitch: string
  cta: string
}

const PICKS: Pick[] = [
  {
    handle: "fanjingshan-flight",
    eyebrow: "Not sure yet? Start here",
    pitch:
      "All six grades in 20g pouches. Taste the whole mountain, then pick your grade. The full price comes back as credit on your next order.",
    cta: "Shop the Flight",
  },
  {
    handle: "ritual-starter",
    eyebrow: "Everything for your first bowl",
    pitch:
      "Any 30g tin plus our stoneware chawan and 100-prong bamboo whisk, for 10% less than buying them apart.",
    cta: "Build your Ritual Starter",
  },
]

export default function StartHere({
  products,
}: {
  products: HttpTypes.StoreProduct[]
}) {
  const picks = PICKS.map((pick) => ({
    pick,
    product: products.find((p) => p.handle === pick.handle),
  })).filter((x): x is { pick: Pick; product: HttpTypes.StoreProduct } => !!x.product)

  if (!picks.length) {
    return null
  }

  return (
    <section className="border-b-rule border-ink">
      <div className="content-container py-12 small:py-16 flex flex-col gap-3">
        <Eyebrow>Start here</Eyebrow>
        <DisplayHeading className="text-5xl small:text-6xl">
          Two easy ways in
        </DisplayHeading>
      </div>
      <div className="grid small:grid-cols-2 gap-[1.5px] bg-ink border-t-rule border-ink">
        {picks.map(({ pick, product }) => {
          const { cheapestPrice } = getProductPrice({ product })
          return (
            <LocalizedClientLink
              key={pick.handle}
              href={`/products/${product.handle}`}
              className="group bg-paper grid grid-cols-1 xsmall:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-6 p-6 small:p-8"
              data-testid={`start-here-${pick.handle}`}
            >
              <Thumbnail
                thumbnail={product.thumbnail}
                images={product.images}
                size="square"
              />
              <div className="flex flex-col gap-4">
                <Eyebrow>{pick.eyebrow}</Eyebrow>
                <h3 className="display text-4xl">{product.title}</h3>
                <p className="text-sm text-ink-soft leading-relaxed">{pick.pitch}</p>
                <div className="mt-auto flex items-center justify-between gap-4 pt-4 border-t-rule border-ink">
                  {cheapestPrice && (
                    <span className="font-mono text-sm">
                      {product.variants && product.variants.length > 1 ? "From " : ""}
                      {cheapestPrice.calculated_price}
                    </span>
                  )}
                  <span className="font-mono text-xs uppercase tracking-label group-hover:text-matcha-dark">
                    {pick.cta} →
                  </span>
                </div>
              </div>
            </LocalizedClientLink>
          )
        })}
      </div>
    </section>
  )
}
