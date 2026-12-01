import { Suspense } from "react"
import { notFound } from "next/navigation"

import { listProductReviews } from "@lib/data/reviews"
import { getSubscriptionOffer } from "@lib/data/subscriptions"
import { getBaseURL } from "@lib/util/env"
import { initialVariant, isTea } from "@lib/retail-catalog"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { clx } from "@modules/common/components/ui"
import ImageGallery from "@modules/products/components/image-gallery"
import ProductActions from "@modules/products/components/product-actions"
import ProductTabs from "@modules/products/components/product-tabs"
import TrackViewedProduct from "@modules/products/components/track-viewed-product"
import { SelectedVariantProvider } from "@modules/products/context/selected-variant"
import ProductInfo from "@modules/products/templates/product-info"
import ProductReviews from "@modules/reviews/components/product-reviews"

import CompleteTheRitual from "./complete-the-ritual"
import ProductActionsWrapper from "./product-actions-wrapper"
import ProductJsonLd from "./product-json-ld"
import ProductStories from "./product-stories"

type ProductTemplateProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  countryCode: string
  /** Variant from ?v_id=, so the first paint already shows its images. */
  selectedVariantId?: string
  /** Other retail products in the region. */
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
  const tea = isTea(product)
  const imageNote = product.metadata?.image_note
  const resolvedInitialVariantId = initialVariant(product, selectedVariantId)?.id

  const [reviews, offer] = await Promise.all([
    listProductReviews(product.id),
    tea ? getSubscriptionOffer(product.id) : null,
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
            className="text-storefront-small text-ink-muted"
          >
            <ol className="flex items-center gap-2 flex-wrap">
              <li>
                <LocalizedClientLink
                  href="/"
                  className="underline underline-offset-4 hover:text-matcha"
                >
                  Home
                </LocalizedClientLink>
              </li>
              <li aria-hidden="true" className="text-ink-muted">
                /
              </li>
              <li>
                <LocalizedClientLink
                  href="/store"
                  className="underline underline-offset-4 hover:text-matcha"
                >
                  Shop
                </LocalizedClientLink>
              </li>
              {product.collection?.title && (
                <>
                  <li aria-hidden="true" className="text-ink-muted">
                    /
                  </li>
                  <li>
                    <LocalizedClientLink
                      href={`/collections/${product.collection.handle}`}
                      className="underline underline-offset-4 hover:text-matcha"
                    >
                      {product.collection.title}
                    </LocalizedClientLink>
                  </li>
                </>
              )}
              <li aria-hidden="true" className="text-ink-muted">
                /
              </li>
              <li className="text-ink" aria-current="page">
                {product.title}
              </li>
            </ol>
          </nav>
        </div>

        <div
          className="content-container grid grid-cols-1 gap-4 pb-16 pt-2 small:grid-cols-[3fr_minmax(0,2fr)] small:gap-6 small:pb-24"
          data-testid="product-container"
        >
          <figure
            className={clx(
              "w-full min-w-0 self-start small:sticky small:top-24",
              product.handle === "ritual-preparation-set" && "mx-auto max-w-[620px]"
            )}
          >
            <ImageGallery product={product} title={product.title} />
            {typeof imageNote === "string" && imageNote && (
              <figcaption className="mt-2 text-storefront-small text-ink-muted">
                {imageNote}
              </figcaption>
            )}
          </figure>

          <div className="flex w-full max-w-[600px] flex-col gap-6">
            <ProductInfo product={product} />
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
            <ProductTabs product={product} />
          </div>
        </div>
      </SelectedVariantProvider>

      <ProductStories tea={tea} hojicha={product.metadata?.kind === "hojicha"} />
      <CompleteTheRitual product={product} catalog={catalog} region={region} />

      <div className="border-t border-mist">
        <ProductReviews productId={product.id} initial={reviews} />
      </div>
    </div>
  )
}

export default ProductTemplate
