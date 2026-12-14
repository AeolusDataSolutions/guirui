import { resolveProductImage } from "@lib/editorial-images"
import { isCutoutImage } from "@lib/util/packshot"
import { clx } from "@modules/common/components/ui"
import Image from "next/image"
import React from "react"

import PlaceholderImage from "@modules/common/icons/placeholder-image"

type ThumbnailProps = {
  thumbnail?: string | null
  images?: { url?: string }[] | null
  size?: "small" | "medium" | "large" | "full" | "square"
  isFeatured?: boolean
  className?: string
  alt?: string
  "data-testid"?: string
  /** Variant `metadata.format`; starter tins ("tin") and refills resolve to their cut-outs. */
  variantFormat?: string | null
  /** Cut-out inset: "default" (12%) for cards, "tight" (4%) for small cart rows. */
  cutoutInset?: "default" | "tight"
}

const Thumbnail: React.FC<ThumbnailProps> = ({
  thumbnail,
  images,
  size = "small",
  isFeatured,
  className,
  alt = "Thumbnail",
  "data-testid": dataTestid,
  variantFormat,
  cutoutInset = "default",
}) => {
  // Starter-tin variants have no thumbnail of their own and the product
  // image list leads with refill art, so a tin line resolves to the known
  // tin cut-out instead of the fallback image. Refill variants carry the
  // tin+refill composite as their thumbnail in the catalog seed, so a
  // refill line resolves to the refill-only cut-out instead.
  const initialImage =
    variantFormat === "refill" &&
    (!thumbnail || thumbnail.includes("guirui-tin-and-refill-cutout.webp"))
      ? resolveProductImage("/images/products/guirui-refill-cutout.webp")
      : variantFormat === "tin" && !thumbnail
        ? resolveProductImage("/images/products/guirui-tin-cutout.webp")
        : resolveProductImage(thumbnail || images?.[0]?.url)

  return (
    <div
      className={clx(
        "relative w-full overflow-hidden rounded-none border transition-opacity duration-150 group-hover:opacity-90",
        isCutoutImage(initialImage) ? "border-transparent" : "border-mist bg-paper-light",
        className,
        {
          "aspect-[11/14]": isFeatured,
          "aspect-[9/16]": !isFeatured && size !== "square",
          "aspect-[1/1]": size === "square",
          "w-[180px]": size === "small",
          "w-[290px]": size === "medium",
          "w-[440px]": size === "large",
          "w-full": size === "full",
        }
      )}
      data-testid={dataTestid}
    >
      <ImageOrPlaceholder image={initialImage} size={size} alt={alt} cutoutInset={cutoutInset} />
    </div>
  )
}

const ImageOrPlaceholder = ({
  image,
  size,
  alt,
  cutoutInset,
}: Pick<ThumbnailProps, "size" | "cutoutInset"> & { image?: string; alt: string }) => {
  return image ? (
    <Image
      src={image}
      alt={alt}
      className={clx(
        "absolute inset-0 object-center",
        isCutoutImage(image)
          ? clx("object-contain", cutoutInset === "tight" ? "p-[4%]" : "p-[12%]")
          : "object-cover"
      )}
      draggable={false}
      sizes="(max-width: 576px) 280px, (max-width: 768px) 360px, (max-width: 992px) 480px, 800px"
      fill
    />
  ) : (
    <div className="w-full h-full absolute inset-0 flex items-center justify-center">
      <PlaceholderImage size={size === "small" ? 16 : 24} />
    </div>
  )
}

export default Thumbnail
