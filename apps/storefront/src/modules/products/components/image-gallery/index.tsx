"use client"

import { getImagesForVariant } from "@lib/util/variant-images"
import { HttpTypes } from "@medusajs/types"
import { useSelectedVariant } from "@modules/products/context/selected-variant"
import Image from "next/image"

type ImageGalleryProps = {
  product: Pick<HttpTypes.StoreProduct, "images" | "variants">
  title?: string
}

const ImageGallery = ({ product, title = "Product" }: ImageGalleryProps) => {
  const { variantId } = useSelectedVariant()
  const images = getImagesForVariant(product, variantId)

  return (
    <div className="grid grid-cols-1 gap-[1.5px] bg-ink border-rule border-ink">
      {images.map((image, index) => (
        <div
          key={image.id}
          className="relative aspect-square w-full overflow-hidden bg-paper-deep"
          id={image.id}
        >
          {!!image.url && (
            <Image
              src={image.url}
              priority={index === 0}
              className="absolute inset-0 object-cover"
              alt={`${title}, image ${index + 1}`}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
            />
          )}
        </div>
      ))}
    </div>
  )
}

export default ImageGallery
