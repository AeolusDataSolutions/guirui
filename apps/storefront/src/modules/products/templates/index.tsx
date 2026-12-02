import { Suspense } from "react"
import { notFound } from "next/navigation"

import { listProductReviews } from "@lib/data/reviews"
import { getSubscriptionOffer } from "@lib/data/subscriptions"
import { getBaseURL } from "@lib/util/env"
import { initialVariant, isTea, refillProduct, teaForRefill } from "@lib/retail-catalog"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { clx } from "@modules/common/components/ui"
import ImageGallery from "@modules/products/components/image-gallery"
import ProductActions from "@modules/products/components/product-actions"
import ProductStory from "@modules/products/components/product-story"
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
  const tinHandle = teaForRefill(product.handle)
  const relatedFormat = tinHandle
    ? catalog.find(({ handle }) => handle === tinHandle)
    : refillProduct(product)
  const isRitualSet = product.handle === "ritual-preparation-set"
  const imageNote = product.metadata?.image_note
  const resolvedInitialVariantId = initialVariant(product, selectedVariantId)?.id

  const [reviews, offer] = await Promise.all([
    listProductReviews(product.id),
    tea && !tinHandle ? getSubscriptionOffer(product.id) : null,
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
        <div className={clx("content-container pt-4 pb-2 small:pt-8 small:pb-4", isRitualSet && "hidden")}>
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
                  href="/#lineup"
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
          className={clx(
            "content-container grid grid-cols-1",
            isRitualSet
              ? "gap-6 pb-12 pt-4 small:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] small:gap-12 small:pb-24 small:pt-10 medium:gap-16"
              : "gap-4 pb-16 pt-2 small:grid-cols-[3fr_minmax(0,2fr)] small:gap-6 small:pb-24"
          )}
          data-testid="product-container"
        >
          <figure
            className={clx(
              "w-full min-w-0 self-start small:sticky small:top-24",
              isRitualSet && "mx-auto max-w-[880px]"
            )}
          >
            <ImageGallery product={product} title={product.title} />
            {typeof imageNote === "string" && imageNote && (
              <figcaption className="mt-2 text-storefront-small text-ink-muted">
                {imageNote}
              </figcaption>
            )}
          </figure>

          <div
            className={clx(
              "flex w-full flex-col",
              isRitualSet
                ? "mx-auto max-w-[30rem] gap-6 text-center small:mx-0 small:gap-8 small:pt-2 small:text-left"
                : "max-w-[600px] gap-6"
            )}
          >
            <ProductInfo product={product} reviewSummary={isRitualSet ? reviews.summary : undefined} />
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
                refillOnly={!!tinHandle}
                region={region}
                offer={offer}
              />
            </Suspense>
            <ProductTabs product={product} />
            {relatedFormat && (
              <LocalizedClientLink
                href={`/products/${relatedFormat.handle}`}
                className="self-start text-storefront-small underline underline-offset-4 hover:text-matcha"
              >
                {tinHandle ? "Shop the refillable tin" : "Shop the 30 g refill"}
              </LocalizedClientLink>
            )}
          </div>
        </div>
      </SelectedVariantProvider>

      {isRitualSet ? (
        <div>
          <ProductStory
            title="From whisking to pouring"
            image="/images/products/ritual-chawan-photo.webp"
            imageAlt="Dark glazed chawan with its pouring lip visible"
            imageAspect="landscape"
          >
            <p>
              Use the curved bamboo spoon to measure matcha into the chawan.
              Its wide bowl gives the whisk room to move, and the shaped lip
              lets you pour the finished matcha into a cup.
            </p>
            <LocalizedClientLink href="/brew" className="btn-secondary self-start">
              Explore the Brew guide
            </LocalizedClientLink>
          </ProductStory>
          <ProductStory
            title="Gilded iron glaze"
            image="/images/products/ritual-ceramic-rim-detail.webp"
            imageAlt="Bronze flecks along the dark glazed ceramic rim"
            imageAspect="landscape"
            imagePosition="right"
          >
            <p>
              Bronze flecks catch the light against the dark glaze on the chawan
              and its matching whisk stand. Rest the whisk on the stand after
              rinsing to help its bamboo tines hold their shape.
            </p>
          </ProductStory>
        </div>
      ) : (
        <ProductStories
          tea={tea}
          hojicha={product.metadata?.kind === "hojicha"}
          showTin={!tinHandle}
        />
      )}
      <CompleteTheRitual product={product} catalog={catalog} region={region} />

      <div className="border-t border-mist">
        <ProductReviews productId={product.id} initial={reviews} />
      </div>
    </div>
  )
}

export default ProductTemplate
