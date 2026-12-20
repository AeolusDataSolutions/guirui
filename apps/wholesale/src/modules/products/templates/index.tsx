import { canSeeCatalog } from "@/lib/util/catalog-access"
import type { CompanyAccess } from "@/lib/util/company-status"
import { HttpTypes } from "@medusajs/types"
import ImageGallery from "@/modules/products/components/image-gallery"
import ProductActions from "@/modules/products/components/product-actions"
import ProductTabs from "@/modules/products/components/product-tabs"
import RelatedProducts from "@/modules/products/components/related-products"
import ProductInfo from "@/modules/products/templates/product-info"
import SkeletonRelatedProducts from "@/modules/skeletons/templates/skeleton-related-products"
import { notFound } from "next/navigation"
import React, { Suspense } from "react"
import ProductFacts from "../components/product-facts"

type ProductTemplateProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  countryCode: string
  access: CompanyAccess
}

const ProductTemplate: React.FC<ProductTemplateProps> = ({
  product,
  region,
  countryCode,
  access,
}) => {
  if (!product || !product.id) {
    return notFound()
  }

  return (
    <div className="flex flex-col gap-16 py-8 small:gap-24 small:py-12">
      <div
        className="content-container grid grid-cols-1 items-start gap-6 small:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
        data-testid="product-container"
      >
        <ImageGallery
          product={{
            title: product.title,
            thumbnail: product.thumbnail,
            images: product.images,
          }}
        />
        <div className="flex w-full min-w-0 max-w-[600px] flex-col gap-6 medium:pl-4">
          <ProductInfo product={product} />
          <ProductActions product={product} region={region} access={access} />
          <ProductFacts product={product} />
          <ProductTabs product={product} />
        </div>
      </div>
      {canSeeCatalog(access) && (
        <div
          className="content-container"
          data-testid="related-products-container"
        >
          <Suspense fallback={<SkeletonRelatedProducts />}>
            <RelatedProducts product={product} countryCode={countryCode} />
          </Suspense>
        </div>
      )}
    </div>
  )
}

export default ProductTemplate
