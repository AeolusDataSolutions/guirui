import { clx } from "@medusajs/ui"
import Image from "next/image"
import React from "react"

import { gridCutout, isCutoutImage, resolveProductImage } from "@/lib/util/packshot"
import PlaceholderImage from "@/modules/common/icons/placeholder-image"

type ThumbnailProps = {
  thumbnail?: string | null
  // TODO: Fix image typings
  images?: any[] | null
  size?: "small" | "medium" | "large" | "full" | "square"
  isFeatured?: boolean
  className?: string
  type?: "preview" | "full"
  alt?: string
  "data-testid"?: string
}

const Thumbnail: React.FC<ThumbnailProps> = ({
  thumbnail,
  images,
  size = "small",
  isFeatured,
  className,
  "data-testid": dataTestid,
  type,
  alt = "",
}) => {
  const initialImage = thumbnail || images?.[0]?.url

  return (
    <div
      className={clx("relative w-full overflow-hidden", className, {
        "aspect-[11/14]": isFeatured,
        "aspect-[9/16]": !isFeatured && size !== "square",
        "aspect-[1/1]": size === "square",
        "w-[180px]": size === "small",
        "w-[290px]": size === "medium",
        "w-[440px]": size === "large",
        "w-full": size === "full",
      })}
      data-testid={dataTestid}
    >
      <ImageOrPlaceholder
        image={initialImage}
        size={size}
        type={type}
        alt={alt}
      />
    </div>
  )
}

const ImageOrPlaceholder = ({
  image,
  size,
  type,
  alt,
}: Pick<ThumbnailProps, "size" | "type" | "alt"> & {
  image?: string | null
}) => {
  const src = resolveProductImage(image)
  const isCutout = isCutoutImage(src)

  const small = src && size === "square" ? gridCutout(src) : undefined
  const imageElement = src ? (
    <Image
      src={src}
      alt={alt ?? ""}
      className={clx("absolute inset-0 object-contain", {
        "p-[12%]": isCutout,
        "p-4": !isCutout && type === "full",
        "p-2": !isCutout && type === "preview",
      })}
      draggable={false}
      quality={50}
      sizes="(max-width: 576px) 280px, (max-width: 768px) 360px, (max-width: 992px) 480px, 800px"
      fill
    />
  ) : (
    <div className="w-full h-full absolute inset-0 flex bg-paper-deep items-center justify-center">
      <PlaceholderImage size={size === "small" ? 16 : 24} />
    </div>
  )

  return small ? (
    <picture>
      <source media="(max-width: 576px)" srcSet={small} />
      <source media="(max-resolution: 1dppx)" srcSet={small} />
      {imageElement}
    </picture>
  ) : imageElement
}

export default Thumbnail
