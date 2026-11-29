import { Metadata } from "next"
import { notFound } from "next/navigation"

import { brand } from "@lib/brand"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { getGradeMeta, sortByGrade } from "@lib/util/grade"
import { canonicalUrl } from "@lib/util/seo"
import type { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ProductPreview from "@modules/products/components/product-preview"
import ComparisonLadder from "@modules/store/components/comparison-ladder"

export const metadata: Metadata = {
  title: `Shop | ${brand.name}`,
  description:
    "Five matcha grades and a roasted hojicha from Fanjing Mountain, in 30g tins and 100g refill pouches, plus the Flight sample box and teaware.",
  alternates: { canonical: canonicalUrl("/store") },
}

const featuredHandles = ["03-grove-matcha", "fanjingshan-flight"]

function ShopSection({
  title,
  products,
  region,
  featured = false,
  className,
}: {
  title: string
  products: HttpTypes.StoreProduct[]
  region: HttpTypes.StoreRegion
  featured?: boolean
  className: string
}) {
  if (!products.length) {
    return null
  }

  return (
    <section className={className} aria-label={title}>
      <h2 className="editorial-heading mb-7 text-2xl small:text-4xl">{title}</h2>
      <ul className={featured
        ? "grid grid-cols-2 gap-x-4 gap-y-10 small:gap-x-8"
        : "grid grid-cols-2 gap-x-4 gap-y-10 small:gap-x-6"
      }>
        {products.map((product) => (
          <li key={product.id}>
            <ProductPreview
              product={product}
              region={region}
              isFeatured={featured}
              priority={featured}
              sizes={featured ? "46vw" : "(min-width: 1024px) 23vw, 46vw"}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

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

  const featured = featuredHandles.flatMap((handle) =>
    products.filter((product) => product.handle === handle)
  )
  const remaining = products.filter((product) => !featuredHandles.includes(product.handle))
  const matcha = sortByGrade(remaining.filter((product) => getGradeMeta(product)?.kind === "matcha"))
  const hojicha = sortByGrade(remaining.filter((product) => getGradeMeta(product)?.kind === "hojicha"))
  const sets = remaining.filter((product) => !getGradeMeta(product) && product.handle !== "whisk-and-bowl-set")
  const teaware = remaining.filter((product) => product.handle === "whisk-and-bowl-set")

  return (
    <div className="bg-paper" data-testid="store-page">
      <header className="content-container pb-9 pt-12 small:pb-12 small:pt-16">
        <div className="flex flex-col justify-between gap-5 small:flex-row small:items-end">
          <div className="flex max-w-xl flex-col gap-4">
            <h1 className="editorial-heading text-4xl small:text-6xl" data-testid="store-page-title">
              The whole mountain
            </h1>
            <p className="text-sm leading-relaxed text-ink-soft small:text-base">
              Shop Fanjing Mountain matcha and roasted hojicha in 30g tins and
              100g refill pouches. Buy any two tins and get the third half price.
            </p>
          </div>

          <nav aria-label="Shop sections" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-soft">
            <LocalizedClientLink href="/categories/matcha" className="inline-flex min-h-11 items-center hover:text-matcha hover:underline">
              Matcha
            </LocalizedClientLink>
            <LocalizedClientLink href="/categories/hojicha" className="inline-flex min-h-11 items-center hover:text-matcha hover:underline">
              Hojicha
            </LocalizedClientLink>
            <LocalizedClientLink href="/collections/sets" className="inline-flex min-h-11 items-center hover:text-matcha hover:underline">
              Sets &amp; teaware
            </LocalizedClientLink>
            <a href="#grade-comparison" className="inline-flex min-h-11 items-center text-matcha underline underline-offset-4">
              Compare grades
            </a>
          </nav>
        </div>
      </header>

      <ShopSection
        title="Featured teas"
        products={featured}
        region={region}
        featured
        className="content-container pb-14 small:pb-20"
      />

      <div className="border-t border-mist">
        <div className="content-container grid gap-14 py-14 small:grid-cols-2 small:gap-x-12 small:gap-y-20 small:py-20">
          <ShopSection title="More matcha grades" products={matcha} region={region} className="min-w-0" />
          <ShopSection title="Sets and refills" products={sets} region={region} className="min-w-0" />
          <ShopSection title="Roasted hojicha" products={hojicha} region={region} className="min-w-0" />
          <ShopSection title="Teaware" products={teaware} region={region} className="min-w-0" />
        </div>
      </div>

      <div className="border-t border-mist">
        <ComparisonLadder id="grade-comparison" products={products} />
      </div>
    </div>
  )
}
