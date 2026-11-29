import { Suspense } from "react"
import { notFound } from "next/navigation"

import { listProductReviews } from "@lib/data/reviews"
import { getSubscriptionOffer } from "@lib/data/subscriptions"
import { getBaseURL } from "@lib/util/env"
import { methodsForProduct } from "@lib/preparation"
import { getGradeMeta } from "@lib/util/grade"
import { HttpTypes } from "@medusajs/types"
import WaysToPrepare from "@modules/brew/components/ways-to-prepare"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ImageGallery from "@modules/products/components/image-gallery"
import ProductActions from "@modules/products/components/product-actions"
import ProductSpecs from "@modules/products/components/product-specs"
import ProductTabs from "@modules/products/components/product-tabs"
import TrackViewedProduct from "@modules/products/components/track-viewed-product"
import { SelectedVariantProvider } from "@modules/products/context/selected-variant"
import ProductInfo from "@modules/products/templates/product-info"
import ProductReviews from "@modules/reviews/components/product-reviews"
import ComparisonLadder from "@modules/store/components/comparison-ladder"

import CompleteTheRitual from "./complete-the-ritual"
import ProductActionsWrapper from "./product-actions-wrapper"
import ProductJsonLd from "./product-json-ld"

type ProductTemplateProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  countryCode: string
  /** Variant from ?v_id=, so the first paint already shows its images. */
  selectedVariantId?: string
  /** Every product in the region, for the ladder and cross-sell. */
  catalog: HttpTypes.StoreProduct[]
}

const ProductTemplate = async ({
  product,
  region,
  countryCode,
  selectedVariantId,
  catalog,
}: ProductTemplateProps) => {
  if (!product || !product.id) {
    return notFound()
  }

  const url = `${getBaseURL()}/${countryCode}/products/${product.handle}`
  const isGrade = !!getGradeMeta(product)
  const resolvedInitialVariantId =
    product.variants?.find((v) => v.id === selectedVariantId)?.id ??
    product.variants?.[0]?.id ??
    null

  const [reviews, offer] = await Promise.all([
    listProductReviews(product.id),
    getSubscriptionOffer(product.id),
  ])

  return (
    <div className="bg-paper">
      <ProductJsonLd
        product={product}
        summary={reviews.summary}
        reviews={reviews.reviews}
      />
      <TrackViewedProduct product={product} url={url} />
      <SelectedVariantProvider initialVariantId={resolvedInitialVariantId}>
        <div className="content-container pt-4 pb-2 small:pt-8 small:pb-4">
          <nav
            aria-label="Breadcrumb"
            className="font-mono text-[11px] tracking-[0.14em] text-ink-muted uppercase"
          >
            <ol className="flex items-center gap-2 flex-wrap">
              <li>
                <LocalizedClientLink
                  href="/"
                  className="hover:text-ink transition-colors"
                >
                  Home
                </LocalizedClientLink>
              </li>
              <li aria-hidden="true" className="text-mist-strong">
                /
              </li>
              <li>
                <LocalizedClientLink
                  href="/store"
                  className="hover:text-ink transition-colors"
                >
                  Shop
                </LocalizedClientLink>
              </li>
              {product.collection?.title && (
                <>
                  <li aria-hidden="true" className="text-mist-strong">
                    /
                  </li>
                  <li>
                    <LocalizedClientLink
                      href={`/collections/${product.collection.handle}`}
                      className="hover:text-ink transition-colors"
                    >
                      {product.collection.title}
                    </LocalizedClientLink>
                  </li>
                </>
              )}
              <li aria-hidden="true" className="text-mist-strong">
                /
              </li>
              <li className="text-ink" aria-current="page">
                {product.title}
              </li>
            </ol>
          </nav>
        </div>

        <div
          className="content-container grid grid-cols-1 small:grid-cols-12 gap-6 small:gap-12 medium:gap-16 pt-2 pb-12 small:pb-20"
          data-testid="product-container"
        >
          <div className="small:col-span-7 small:sticky small:top-24 self-start w-full">
            <ImageGallery product={product} title={product.title} />
          </div>

          <div className="small:col-span-5 flex flex-col gap-6 small:gap-7">
            <ProductInfo product={product} summary={reviews.summary} />
            <Suspense
              fallback={
                <ProductActions
                  disabled={true}
                  product={product}
                  region={region}
                  offer={offer}
                />
              }
            >
              <ProductActionsWrapper
                id={product.id}
                region={region}
                offer={offer}
              />
            </Suspense>
            <ProductSpecs product={product} />
            <WaysToPrepare selections={methodsForProduct(product)} />
            <ProductTabs product={product} />
          </div>
        </div>
      </SelectedVariantProvider>

      <div className="border-t border-mist">
        <ProductReviews productId={product.id} initial={reviews} />
      </div>

      <CompleteTheRitual product={product} catalog={catalog} />

      <div className="border-t border-mist">
        <ComparisonLadder
          products={catalog}
          activeHandle={product.handle}
          heading={!isGrade}
          eyebrow="The Ladder · 01 – 06"
          title={isGrade ? "Compare the other grades" : "Compare all six grades"}
        />
      </div>
    </div>
  )
}

export default ProductTemplate
