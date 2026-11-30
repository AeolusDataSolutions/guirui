import { Metadata } from "next"
import { notFound } from "next/navigation"

import { brand } from "@lib/brand"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { shopNav } from "@lib/navigation"
import { productsInOrder, teaHandles, teawareHandles } from "@lib/retail-catalog"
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

function ShopSection({
  title,
  id,
  products,
  region,
  priority = false,
}: {
  title: string
  id: string
  products: HttpTypes.StoreProduct[]
  region: HttpTypes.StoreRegion
  priority?: boolean
}) {
  if (!products.length) {
    return null
  }

  return (
    <section id={id} className="scroll-mt-24" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="editorial-heading mb-6 text-storefront-mobile-heading small:text-storefront-section">
        {title}
      </h2>
      <ul className="grid grid-cols-2 gap-4 small:grid-cols-3 small:gap-6">
        {products.map((product) => (
          <li key={product.id}>
            <ProductPreview product={product} region={region} priority={priority} />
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

  const teas = productsInOrder(products, teaHandles)
  const teaware = productsInOrder(products, teawareHandles)

  return (
    <div className="content-container bg-paper pb-16 pt-10 small:pb-24 small:pt-16" data-testid="store-page">
      <header className="mb-8 small:mb-12">
        <div className="max-w-reading space-y-3">
          <h1 className="display" data-testid="store-page-title">
            Tea from Fanjing Mountain
          </h1>
          <p className="max-w-prose text-storefront-body text-ink-muted">
            Ceremonial matcha and roasted hojicha in 30g refillable tins and 12-stick packs.
          </p>
        </div>

        <nav aria-label="Shop sections" className="mt-4 flex flex-wrap gap-x-5 text-storefront-small text-ink-muted">
          {shopNav.map(({ href, label }) => (
            <LocalizedClientLink
              key={href}
              href={href}
              className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-matcha"
            >
              {label}
            </LocalizedClientLink>
          ))}
        </nav>
      </header>

      <div className="flex flex-col gap-16 small:gap-24">
        <ShopSection id="tea" title="Tea" products={teas} region={region} priority />
        <ShopSection id="teaware" title="Teaware" products={teaware} region={region} />
      </div>
    </div>
  )
}
