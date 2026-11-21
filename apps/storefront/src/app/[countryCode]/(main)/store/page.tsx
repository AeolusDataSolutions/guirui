import { Metadata } from "next"
import { notFound } from "next/navigation"

import { brand } from "@lib/brand"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { getGradeMeta } from "@lib/util/grade"
import { canonicalUrl } from "@lib/util/seo"
import { DisplayHeading, Eyebrow } from "@modules/common/components/label"
import Ladder from "@modules/home/components/ladder"
import ProductPreview from "@modules/products/components/product-preview"

export const metadata: Metadata = {
  title: `Shop | ${brand.name}`,
  description:
    "Five matcha grades and a roasted hojicha from Fanjing Mountain, in 30g tins and 100g refill pouches, plus the Flight sample box and teaware.",
  alternates: { canonical: canonicalUrl("/store") },
}

/** Curated shop: the grade ladder first, then sets and teaware. */
export default async function StorePage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const region = await getRegion(countryCode)

  if (!region) {
    notFound()
  }

  const {
    response: { products },
  } = await listProducts({ countryCode, queryParams: { limit: 50 } })

  const order = [
    "fanjingshan-flight",
    "ritual-starter",
    "tin-and-refill",
    "whisk-and-bowl-set",
  ]
  const sets = products
    .filter((p) => !getGradeMeta(p))
    .sort((a, b) => order.indexOf(a.handle) - order.indexOf(b.handle))

  return (
    <div data-testid="store-page">
      <div className="content-container pt-12 small:pt-16 flex flex-col gap-3">
        <Eyebrow>Shop</Eyebrow>
        <DisplayHeading as="h1" className="text-6xl small:text-7xl" >
          <span data-testid="store-page-title">The whole mountain</span>
        </DisplayHeading>
        <p className="text-ink-soft max-w-2xl leading-relaxed">
          Every grade comes in a 30g tin or a 100g refill pouch that works out
          about 25% cheaper per gram. Buy any two tins and the third is half
          price, automatically.
        </p>
      </div>

      <div className="mt-10">
        <Ladder products={products} heading={false} />
      </div>

      <section className="content-container py-12 small:py-16 flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <Eyebrow>Sets & teaware</Eyebrow>
          <DisplayHeading className="text-4xl small:text-5xl">
            Start, share or refill
          </DisplayHeading>
        </div>
        <ul className="grid grid-cols-2 small:grid-cols-4 gap-x-6 gap-y-10">
          {sets.map((p) => (
            <li key={p.id}>
              <ProductPreview product={p} region={region} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
