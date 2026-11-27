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
    <div className="flex flex-col gap-y-2 my-2">
      <div
        className="content-container grid grid-cols-1 md:grid-cols-2 gap-2 w-full h-fit"
        data-testid="product-container"
      >
        <ImageGallery
          product={{
            title: product.title,
            thumbnail: product.thumbnail,
            images: product.images,
          }}
        />
        <div className="flex flex-col bg-paper-deep w-full gap-6 items-start justify-center small:p-20 p-6 h-full">
          <ProductInfo product={product} />
          <ProductActions product={product} region={region} access={access} />
          <ProductFacts product={product} />
        </div>
      </div>
      <div className="content-container">
        <ProductTabs
          product={{
            description: product.description,
            weight: product.weight,
            height: product.height,
            width: product.width,
            length: product.length,
            metadata: product.metadata,
          }}
        />
      </div>
      <div
        className="content-container"
        data-testid="related-products-container"
      >
        <Suspense fallback={<SkeletonRelatedProducts />}>
          <RelatedProducts product={product} countryCode={countryCode} />
        </Suspense>
      </div>
    </div>
  )
}

export default ProductTemplate
