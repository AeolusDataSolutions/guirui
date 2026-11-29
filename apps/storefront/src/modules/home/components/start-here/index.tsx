import Image from "next/image"

import { getEditorialProductImage } from "@lib/editorial-images"
import { getProductPrice } from "@lib/util/get-product-price"
import { HttpTypes } from "@medusajs/types"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PlaceholderImage from "@modules/common/icons/placeholder-image"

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
  })).filter(
    (x): x is { pick: Pick; product: HttpTypes.StoreProduct } => !!x.product
  )

  if (!picks.length) {
    return null
  }

  return (
    <section className="border-t border-mist bg-paper">
      <div className="content-container py-16 small:py-24 flex flex-col gap-10 small:gap-12">
        <div className="flex flex-col gap-3 max-w-xl">
          <Eyebrow>Start here</Eyebrow>
          <h2 className="editorial-heading text-3xl xsmall:text-4xl small:text-5xl">
            Two easy ways in
          </h2>
        </div>

        <div className="grid small:grid-cols-2 gap-8 small:gap-10">
          {picks.map(({ pick, product }) => {
            const { cheapestPrice } = getProductPrice({ product })
            const imageSrc =
              getEditorialProductImage(product.handle) ||
              product.thumbnail ||
              product.images?.[0]?.url ||
              null

            return (
              <LocalizedClientLink
                key={pick.handle}
                href={`/products/${product.handle}`}
                className="group bg-paper-light border border-mist p-6 small:p-8 grid grid-cols-1 xsmall:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-6 items-stretch transition-colors hover:border-mist-strong"
                data-testid={`start-here-${pick.handle}`}
              >
                <div className="relative aspect-square w-full overflow-hidden bg-paper border border-mist/80">
                  {imageSrc ? (
                    <Image
                      src={imageSrc}
                      alt={product.title}
                      fill
                      sizes="(min-width: 1024px) 20vw, 48vw"
                      className="object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-ink-muted">
                      <PlaceholderImage size={24} />
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-3.5">
                  <Eyebrow>{pick.eyebrow}</Eyebrow>
                  <h3 className="font-serif font-normal text-2xl small:text-3xl text-ink leading-tight group-hover:text-matcha transition-colors">
                    {product.title}
                  </h3>
                  <p className="text-sm text-ink-soft leading-relaxed">
                    {pick.pitch}
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-4 pt-4 border-t border-mist">
                    {cheapestPrice && (
                      <span className="font-mono text-sm text-ink tabular-nums">
                        {product.variants && product.variants.length > 1
                          ? "From "
                          : ""}
                        {cheapestPrice.calculated_price}
                      </span>
                    )}
                    <span className="font-mono text-xs uppercase tracking-[0.12em] text-matcha group-hover:text-matcha-dark transition-colors">
                      {pick.cta} →
                    </span>
                  </div>
                </div>
              </LocalizedClientLink>
            )
          })}
        </div>
      </div>
    </section>
  )
}
