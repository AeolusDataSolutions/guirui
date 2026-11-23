import { Suspense } from "react"

import { getBaseURL } from "@lib/util/env"
import { methodsForProduct } from "@lib/preparation"
import { getGradeMeta } from "@lib/util/grade"
import { HttpTypes } from "@medusajs/types"
import WaysToPrepare from "@modules/brew/components/ways-to-prepare"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Ladder from "@modules/home/components/ladder"
import ImageGallery from "@modules/products/components/image-gallery"
import ProductActions from "@modules/products/components/product-actions"
import ProductSpecs from "@modules/products/components/product-specs"
import ProductTabs from "@modules/products/components/product-tabs"
import TrackViewedProduct from "@modules/products/components/track-viewed-product"
import ProductInfo from "@modules/products/templates/product-info"
import { SelectedVariantProvider } from "@modules/products/context/selected-variant"
import { listProductReviews } from "@lib/data/reviews"
import { getSubscriptionOffer } from "@lib/data/subscriptions"
import ProductReviews from "@modules/reviews/components/product-reviews"
import { notFound } from "next/navigation"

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
  // Fetched here, on the server, so the purchase choice renders with the page
  // instead of after a client request. Null when the feature is off or the
  // product has no plan.
  const [reviews, offer] = await Promise.all([
    listProductReviews(product.id),
    getSubscriptionOffer(product.id),
  ])

  return (
    <>
      <ProductJsonLd
        product={product}
        summary={reviews.summary}
        reviews={reviews.reviews}
      />
      <TrackViewedProduct product={product} url={url} />
      <SelectedVariantProvider initialVariantId={selectedVariantId}>
        <div className="content-container pt-6 pb-2">
          <nav aria-label="Breadcrumb" className="text-xs font-mono tracking-widest text-ink-muted uppercase">
            <ol className="flex items-center gap-2 flex-wrap">
              <li>
                <LocalizedClientLink href="/" className="hover:text-ink transition-colors">
                  Home
                </LocalizedClientLink>
              </li>
              <li className="text-ink/40">/</li>
              <li>
                <LocalizedClientLink href="/store" className="hover:text-ink transition-colors">
                  Store
                </LocalizedClientLink>
              </li>
              {product.collection?.title && (
                <>
                  <li className="text-ink/40">/</li>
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
              <li className="text-ink/40">/</li>
              <li className="text-ink font-semibold" aria-current="page">
                {product.title}
              </li>
            </ol>
          </nav>
        </div>

        <div
          className="content-container grid grid-cols-1 small:grid-cols-2 gap-10 small:gap-16 pt-2 pb-8 small:pb-12"
          data-testid="product-container"
        >
          <div className="small:sticky small:top-28 self-start w-full">
            <ImageGallery product={product} title={product.title} />
          </div>
          <div className="flex flex-col gap-8">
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

      <div className="border-t-rule border-ink">
        <ProductReviews productId={product.id} initial={reviews} />
      </div>

      <CompleteTheRitual product={product} catalog={catalog} />

      <div className="border-t-rule border-ink">
        <Ladder
          products={catalog}
          activeHandle={product.handle}
          heading={!isGrade}
        />
      </div>
    </>
  )
}

export default ProductTemplate
