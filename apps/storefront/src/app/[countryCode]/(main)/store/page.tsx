import { Metadata } from "next"
import { notFound } from "next/navigation"

import { brand } from "@lib/brand"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { productsInOrder, teaHandles, teawareHandles } from "@lib/retail-catalog"
import { shopNav } from "@lib/navigation"
import { canonicalUrl } from "@lib/util/seo"
import type { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ProductPreview from "@modules/products/components/product-preview"

export const metadata: Metadata = {
  title: `Shop | ${brand.name}`,
  description:
    "Ceremonial matcha and roasted hojicha in 30g refillable tins and 12-stick packs, with teaware for whisking.",
  alternates: { canonical: canonicalUrl("/store") },
}

const featuredHandles = teaHandles

function ShopSection({
  title,
  id,
  products,
  region,
  featured = false,
  className,
}: {
  title: string
  id?: string
  products: HttpTypes.StoreProduct[]
  region: HttpTypes.StoreRegion
  featured?: boolean
  className: string
}) {
  if (!products.length) {
    return null
  }

  return (
    <section id={id} className={className} aria-label={title}>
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

  const featured = productsInOrder(products, featuredHandles)
  const teaware = productsInOrder(products, teawareHandles)

  return (
    <div className="bg-paper" data-testid="store-page">
      <header className="content-container pb-9 pt-12 small:pb-12 small:pt-16">
        <div className="flex flex-col justify-between gap-5 small:flex-row small:items-end">
          <div className="flex max-w-xl flex-col gap-4">
            <h1 className="editorial-heading text-4xl small:text-6xl" data-testid="store-page-title">
              Tea from Fanjing Mountain
            </h1>
            <p className="text-sm leading-relaxed text-ink-soft small:text-base">
              Ceremonial matcha and roasted hojicha in 30g refillable tins and 12-stick packs.
            </p>
            <p className="text-sm leading-relaxed text-ink-soft small:text-base">
              Buy two 30g refillable tins and get the third half price.
            </p>
          </div>

          <nav aria-label="Shop sections" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-soft">
            {shopNav.map(({ href, label }) => (
              <LocalizedClientLink
                key={href}
                href={href}
                className="inline-flex min-h-11 items-center hover:text-matcha hover:underline"
              >
                {label}
              </LocalizedClientLink>
            ))}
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
          <ShopSection id="teaware" title="Teaware" products={teaware} region={region} className="min-w-0 scroll-mt-24" />
        </div>
      </div>
    </div>
  )
}
